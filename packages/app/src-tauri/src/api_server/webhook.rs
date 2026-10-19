use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

use axum::body::{Body, Bytes};
use axum::extract::{ConnectInfo, Path, Query, State};
use axum::http::{HeaderMap, HeaderName, HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use tauri::Emitter;
use tokio::sync::oneshot;

use super::server::{tokens_match, AppState};
use super::state::{
    current_timestamp_ms, normalize_webhook_path, ApiWebhookRequest, ApiWebhookResponse,
};

static WEBHOOK_SEQ: AtomicU64 = AtomicU64::new(1);

/// Request bodies above this size are rejected with 413.
pub const MAX_WEBHOOK_BODY_BYTES: usize = 1024 * 1024;

/// Hard cap on how long a caller waits for the frontend; per-trigger timeouts stay below it.
const RESPONSE_TIMEOUT: Duration = Duration::from_secs(35);

/// Headers and query keys that may carry the webhook secret (or the API token). Never forwarded.
const SECRET_HEADERS: [&str; 2] = ["x-webhook-secret", "x-stream-kit-token"];
const SECRET_QUERY_KEYS: [&str; 2] = ["secret", "token"];

fn new_request_id() -> String {
    format!(
        "w{}-{}",
        current_timestamp_ms(),
        WEBHOOK_SEQ.fetch_add(1, Ordering::Relaxed)
    )
}

/// Reads the secret from `Authorization: Bearer`, a secret header or a `?secret=` / `?token=` query.
fn provided_secret<'a>(headers: &'a HeaderMap, query: &'a HashMap<String, String>) -> Option<&'a str> {
    let bearer = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .map(str::trim);

    bearer
        .or_else(|| {
            SECRET_HEADERS.iter().find_map(|name| {
                headers
                    .get(*name)
                    .and_then(|value| value.to_str().ok())
                    .map(str::trim)
            })
        })
        .or_else(|| {
            SECRET_QUERY_KEYS
                .iter()
                .find_map(|key| query.get(*key).map(String::as_str))
        })
        .filter(|secret| !secret.is_empty())
}

enum RouteAccess {
    Unknown,
    Denied,
    Allowed,
}

/// A route secret unlocks its path; routes registered without one accept the API server token.
fn check_access(state: &AppState, path: &str, provided: Option<&str>) -> RouteAccess {
    let Ok(routes) = state.webhook_routes.read() else {
        return RouteAccess::Unknown;
    };
    let Some(secrets) = routes.get(path) else {
        return RouteAccess::Unknown;
    };
    let Some(provided) = provided else {
        return RouteAccess::Denied;
    };

    let allowed = secrets.iter().any(|secret| match secret {
        Some(secret) => tokens_match(provided, secret),
        None => tokens_match(provided, &state.token),
    });

    if allowed {
        RouteAccess::Allowed
    } else {
        RouteAccess::Denied
    }
}

fn json_response(status: StatusCode, body: &str) -> Response {
    (
        status,
        [(axum::http::header::CONTENT_TYPE, "application/json")],
        body.to_string(),
    )
        .into_response()
}

fn build_response(response: ApiWebhookResponse) -> Response {
    let status = StatusCode::from_u16(response.status).unwrap_or(StatusCode::OK);
    let mut builder = Response::builder().status(status);

    for (name, value) in &response.headers {
        if let (Ok(name), Ok(value)) = (
            HeaderName::from_bytes(name.trim().as_bytes()),
            HeaderValue::from_str(value),
        ) {
            builder = builder.header(name, value);
        }
    }

    builder
        .body(Body::from(response.body))
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

pub async fn webhook_handler(
    State(state): State<AppState>,
    ConnectInfo(remote_addr): ConnectInfo<SocketAddr>,
    method: Method,
    Path(path): Path<String>,
    Query(mut query): Query<HashMap<String, String>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    match check_access(
        &state,
        &normalize_webhook_path(&path),
        provided_secret(&headers, &query),
    ) {
        RouteAccess::Unknown => {
            return json_response(
                StatusCode::NOT_FOUND,
                r#"{"error":"No webhook on this path."}"#,
            );
        }
        RouteAccess::Denied => {
            return json_response(StatusCode::UNAUTHORIZED, r#"{"error":"invalid secret"}"#);
        }
        RouteAccess::Allowed => {}
    }

    // The secret never reaches actions or variables.
    for key in SECRET_QUERY_KEYS {
        query.remove(key);
    }
    let forwarded_headers = headers
        .iter()
        .filter(|(name, _)| {
            *name != axum::http::header::AUTHORIZATION && !SECRET_HEADERS.contains(&name.as_str())
        })
        .filter_map(|(name, value)| {
            value
                .to_str()
                .ok()
                .map(|value| (name.as_str().to_string(), value.to_string()))
        })
        .collect();

    let request_id = new_request_id();
    let (response_tx, response_rx) = oneshot::channel();

    match state.pending_webhooks.lock() {
        Ok(mut pending) => {
            pending.insert(request_id.clone(), response_tx);
        }
        Err(_) => {
            return json_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                r#"{"error":"webhook state unavailable"}"#,
            );
        }
    }

    let emitted = state.app_handle.emit(
        "api-server-webhook",
        ApiWebhookRequest {
            request_id: request_id.clone(),
            method: method.as_str().to_string(),
            path,
            query,
            headers: forwarded_headers,
            body: String::from_utf8_lossy(&body).into_owned(),
            remote_addr: remote_addr.ip().to_string(),
            timestamp: current_timestamp_ms(),
        },
    );

    if emitted.is_err() {
        if let Ok(mut pending) = state.pending_webhooks.lock() {
            pending.remove(&request_id);
        }
        return json_response(
            StatusCode::SERVICE_UNAVAILABLE,
            r#"{"error":"app unavailable"}"#,
        );
    }

    match tokio::time::timeout(RESPONSE_TIMEOUT, response_rx).await {
        Ok(Ok(response)) => build_response(response),
        // Sender dropped: the server is stopping.
        Ok(Err(_)) => json_response(
            StatusCode::SERVICE_UNAVAILABLE,
            r#"{"error":"server stopping"}"#,
        ),
        Err(_) => {
            if let Ok(mut pending) = state.pending_webhooks.lock() {
                pending.remove(&request_id);
            }
            json_response(StatusCode::GATEWAY_TIMEOUT, r#"{"error":"timeout"}"#)
        }
    }
}
