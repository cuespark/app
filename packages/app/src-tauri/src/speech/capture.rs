//! Microphone capture with cpal. The stream lives on its own thread (streams aren't `Send` on
//! every backend); samples are downmixed to mono f32 and handed to the segmenter.

use std::str::FromStr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, SyncSender};
use std::sync::Arc;
use std::thread::{self, JoinHandle};
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{Device, DeviceId, FromSample, SampleFormat, SizedSample, StreamConfig};
use serde::Serialize;

use super::segmenter::SegMsg;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InputDeviceInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

fn device_name(device: &Device) -> String {
    device
        .description()
        .map(|description| description.name().to_string())
        .unwrap_or_else(|_| "Microphone".to_string())
}

pub fn list_input_devices() -> Result<Vec<InputDeviceInfo>, String> {
    let host = cpal::default_host();
    let default_id = host
        .default_input_device()
        .and_then(|device| device.id().ok());
    let devices = host
        .input_devices()
        .map_err(|error| format!("failed to list microphones: {error}"))?;

    Ok(devices
        .filter_map(|device| {
            let id = device.id().ok()?;
            Some(InputDeviceInfo {
                is_default: default_id.as_ref() == Some(&id),
                id: id.to_string(),
                name: device_name(&device),
            })
        })
        .collect())
}

pub struct CaptureInfo {
    pub device_name: String,
    /// True when the configured microphone wasn't found and the default one is used.
    pub fallback: bool,
}

pub struct CaptureHandle {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl CaptureHandle {
    pub fn stop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

impl Drop for CaptureHandle {
    fn drop(&mut self) {
        self.stop();
    }
}

fn pick_device(device_id: Option<&str>) -> Result<(Device, bool), String> {
    let host = cpal::default_host();
    if let Some(id) = device_id.filter(|id| !id.is_empty()) {
        if let Some(device) = DeviceId::from_str(id)
            .ok()
            .and_then(|parsed| host.device_by_id(&parsed))
        {
            return Ok((device, false));
        }
        let device = host
            .default_input_device()
            .ok_or_else(|| "No microphone found.".to_string())?;
        return Ok((device, true));
    }
    host.default_input_device()
        .map(|device| (device, false))
        .ok_or_else(|| "No microphone found.".to_string())
}

fn build_stream<T>(
    device: &Device,
    config: &StreamConfig,
    sink: SyncSender<SegMsg>,
    on_error: Arc<dyn Fn(String) + Send + Sync>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let channels = config.channels.max(1) as usize;
    device
        .build_input_stream::<T, _, _>(
            config,
            move |data: &[T], _| {
                let mono: Vec<f32> = data
                    .chunks(channels)
                    .map(|frame| {
                        frame.iter().map(|s| s.to_sample::<f32>()).sum::<f32>() / channels as f32
                    })
                    .collect();
                // Dropping audio beats blocking the audio thread when the segmenter lags.
                let _ = sink.try_send(SegMsg::Audio(mono));
            },
            move |error| on_error(format!("Microphone error: {error}")),
            None,
        )
        .map_err(|error| format!("failed to open microphone: {error}"))
}

/// Opens the microphone and starts streaming to `sink`. Sends `SegMsg::Format` first.
pub fn start(
    device_id: Option<String>,
    sink: SyncSender<SegMsg>,
    on_error: Arc<dyn Fn(String) + Send + Sync>,
) -> Result<(CaptureHandle, CaptureInfo), String> {
    let stop = Arc::new(AtomicBool::new(false));
    let stop_thread = stop.clone();
    let (ready_tx, ready_rx) = mpsc::channel::<Result<CaptureInfo, String>>();

    let thread = thread::Builder::new()
        .name("speech-capture".into())
        .spawn(move || {
            let opened = (|| {
                let (device, fallback) = pick_device(device_id.as_deref())?;
                let supported = device
                    .default_input_config()
                    .map_err(|error| format!("failed to read microphone format: {error}"))?;
                let config = supported.config();
                let _ = sink.send(SegMsg::Format(config.sample_rate));

                let stream = match supported.sample_format() {
                    SampleFormat::F32 => {
                        build_stream::<f32>(&device, &config, sink.clone(), on_error.clone())
                    }
                    SampleFormat::I16 => {
                        build_stream::<i16>(&device, &config, sink.clone(), on_error.clone())
                    }
                    SampleFormat::I32 => {
                        build_stream::<i32>(&device, &config, sink.clone(), on_error.clone())
                    }
                    SampleFormat::U16 => {
                        build_stream::<u16>(&device, &config, sink.clone(), on_error.clone())
                    }
                    SampleFormat::U8 => {
                        build_stream::<u8>(&device, &config, sink.clone(), on_error.clone())
                    }
                    SampleFormat::I8 => {
                        build_stream::<i8>(&device, &config, sink.clone(), on_error.clone())
                    }
                    other => Err(format!("unsupported microphone sample format: {other}")),
                }?;
                stream
                    .play()
                    .map_err(|error| format!("failed to start microphone: {error}"))?;
                Ok((
                    stream,
                    CaptureInfo {
                        device_name: device_name(&device),
                        fallback,
                    },
                ))
            })();

            match opened {
                Ok((stream, info)) => {
                    let _ = ready_tx.send(Ok(info));
                    while !stop_thread.load(Ordering::SeqCst) {
                        thread::sleep(Duration::from_millis(50));
                    }
                    drop(stream);
                }
                Err(error) => {
                    let _ = ready_tx.send(Err(error));
                }
            }
        })
        .map_err(|error| format!("failed to start capture thread: {error}"))?;

    let mut handle = CaptureHandle {
        stop,
        thread: Some(thread),
    };

    match ready_rx.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(info)) => Ok((handle, info)),
        Ok(Err(error)) => {
            handle.stop();
            Err(error)
        }
        Err(_) => {
            handle.stop();
            Err("The microphone did not respond.".to_string())
        }
    }
}
