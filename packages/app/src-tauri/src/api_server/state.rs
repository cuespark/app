use std::collections::HashMap;
use std::sync::{Arc, Mutex, RwLock as StdRwLock};

use serde::{Deserialize, Serialize};
use tokio::sync::{broadcast, oneshot, RwLock};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiServerStatus {
    pub running: bool,
    pub port: u16,
    pub bind: String,
    pub base_url: String,
    pub ws_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiOutboundMessage {
    /// Empty = deliver to every connected client. Otherwise only listed clients.
    pub client_ids: Vec<String>,
    pub data: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiIncomingRequest {
    pub client_id: String,
    pub raw: String,
    pub timestamp: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiClientLifecycleEvent {
    pub client_id: String,
    pub event: String,
    pub timestamp: u64,
}

/// Inbound webhook forwarded to the frontend as `api-server-webhook`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiWebhookRequest {
    pub request_id: String,
    pub method: String,
    pub path: String,
    pub query: HashMap<String, String>,
    pub headers: HashMap<String, String>,
    pub body: String,
    pub remote_addr: String,
    pub timestamp: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiWebhookResponse {
    pub status: u16,
    #[serde(default)]
    pub headers: HashMap<String, String>,
    #[serde(default)]
    pub body: String,
}

/// Webhook requests waiting for the frontend to answer, keyed by request id.
pub type PendingWebhooks = Arc<Mutex<HashMap<String, oneshot::Sender<ApiWebhookResponse>>>>;

/// A path the frontend listens on. Without a secret, callers use the API server token.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiWebhookRoute {
    pub path: String,
    pub secret: Option<String>,
}

/// Registered webhook paths (normalized) and the secrets that unlock them.
/// Lives outside the running server so registrations survive restarts.
pub type WebhookRoutes = Arc<StdRwLock<HashMap<String, Vec<Option<String>>>>>;

/// Lowercase, without leading/trailing slashes; matches `normalizeWebhookPath` in the frontend.
pub fn normalize_webhook_path(path: &str) -> String {
    path.trim().trim_matches('/').to_lowercase()
}

#[derive(Debug, Deserialize)]
struct AuthFrame {
    #[serde(rename = "type")]
    frame_type: String,
    token: Option<String>,
}

pub fn parse_auth_frame(text: &str) -> Option<String> {
    let frame: AuthFrame = serde_json::from_str(text).ok()?;
    if frame.frame_type != "auth" {
        return None;
    }
    frame.token.filter(|token| !token.is_empty())
}

pub fn current_timestamp_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

pub fn build_status(running: bool, port: u16, bind: &str) -> ApiServerStatus {
    let host = if bind == "0.0.0.0" {
        "127.0.0.1"
    } else {
        bind
    };

    ApiServerStatus {
        running,
        port,
        bind: bind.to_string(),
        base_url: if running {
            format!("http://{host}:{port}")
        } else {
            String::new()
        },
        ws_url: if running {
            format!("ws://{host}:{port}/ws")
        } else {
            String::new()
        },
    }
}

pub struct ApiServerInner {
    pub port: u16,
    pub bind: String,
    pub broadcast_tx: broadcast::Sender<ApiOutboundMessage>,
    pub shutdown_tx: Option<tokio::sync::oneshot::Sender<()>>,
    pub pending_webhooks: PendingWebhooks,
}

pub struct ApiServerState {
    inner: Arc<RwLock<Option<ApiServerInner>>>,
    webhook_routes: WebhookRoutes,
}

impl Default for ApiServerState {
    fn default() -> Self {
        Self {
            inner: Arc::new(RwLock::new(None)),
            webhook_routes: Arc::new(StdRwLock::new(HashMap::new())),
        }
    }
}

impl ApiServerState {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn webhook_routes(&self) -> WebhookRoutes {
        self.webhook_routes.clone()
    }

    pub fn set_webhook_routes(&self, routes: Vec<ApiWebhookRoute>) -> Result<(), String> {
        let mut next: HashMap<String, Vec<Option<String>>> = HashMap::new();

        for route in routes {
            let path = normalize_webhook_path(&route.path);
            if path.is_empty() {
                continue;
            }

            let secret = route.secret.filter(|secret| !secret.trim().is_empty());
            next.entry(path).or_default().push(secret);
        }

        *self
            .webhook_routes
            .write()
            .map_err(|_| "webhook routes are poisoned".to_string())? = next;
        Ok(())
    }

    pub async fn is_running(&self) -> bool {
        self.inner.read().await.is_some()
    }

    pub async fn status(&self) -> ApiServerStatus {
        let guard = self.inner.read().await;

        if let Some(inner) = guard.as_ref() {
            build_status(true, inner.port, &inner.bind)
        } else {
            build_status(false, 0, "")
        }
    }

    pub async fn set_running(&self, inner: ApiServerInner) {
        let mut guard = self.inner.write().await;
        *guard = Some(inner);
    }

    pub async fn clear(&self) {
        let mut guard = self.inner.write().await;

        if let Some(mut inner) = guard.take() {
            if let Some(shutdown_tx) = inner.shutdown_tx.take() {
                let _ = shutdown_tx.send(());
            }

            // Dropping the senders answers waiting webhook callers right away.
            if let Ok(mut pending) = inner.pending_webhooks.lock() {
                pending.clear();
            }
        }
    }

    pub async fn send(&self, client_ids: Vec<String>, data: String) -> Result<(), String> {
        let guard = self.inner.read().await;
        let inner = guard
            .as_ref()
            .ok_or_else(|| "API server is not running".to_string())?;

        let _ = inner.broadcast_tx.send(ApiOutboundMessage { client_ids, data });
        Ok(())
    }

    pub async fn respond_webhook(
        &self,
        request_id: &str,
        response: ApiWebhookResponse,
    ) -> Result<(), String> {
        let guard = self.inner.read().await;
        let inner = guard
            .as_ref()
            .ok_or_else(|| "API server is not running".to_string())?;

        let sender = inner
            .pending_webhooks
            .lock()
            .map_err(|_| "webhook state is poisoned".to_string())?
            .remove(request_id);

        // A missing sender means the caller already timed out; nothing left to answer.
        if let Some(sender) = sender {
            let _ = sender.send(response);
        }

        Ok(())
    }
}
