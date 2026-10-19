//! Turns the microphone stream into utterances.
//!
//! - Continuous mode: energy-based voice activity detection with an adaptive noise floor.
//! - Push-to-talk: everything between begin and end (plus a short tail) is one utterance, tagged
//!   `push-to-talk`, never also emitted as continuous.
//!
//! Silence is never sent to Whisper, which would otherwise invent text for it.

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{Receiver, Sender};
use std::sync::{Arc, RwLock};
use std::time::{SystemTime, UNIX_EPOCH};

use super::dsp::{rms_dbfs, Resampler, TARGET_RATE};

const FRAME_MS: u32 = 20;
const FRAME_SAMPLES: usize = (TARGET_RATE as usize * FRAME_MS as usize) / 1000;
const PRE_ROLL_FRAMES: usize = 15; // 300 ms
const START_FRAMES: u32 = 3;
const MIN_VOICED_MS: u32 = 300;
const TRAILING_KEEP_MS: u32 = 150;
const PTT_TAIL_FRAMES: u32 = 12; // 240 ms
const PTT_MAX_MS: u32 = 30_000;
/// Interim text runs back-to-back: as soon as the recognizer is free, at most every 300 ms.
const PARTIAL_MIN_MS: u32 = 500;
const PARTIAL_INTERVAL_MS: u32 = 300;
const LEVEL_INTERVAL_MS: u32 = 100;
const SILENT_MIC_MS: u32 = 5_000;
const FLOOR_MIN: f32 = -75.0;
const FLOOR_MAX: f32 = -35.0;
const START_MIN_DB: f32 = -50.0;

pub enum SegMsg {
    Format(u32),
    Audio(Vec<f32>),
    PttBegin,
    PttEnd,
    SetContinuous(bool),
    Stop,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Source {
    Continuous,
    PushToTalk,
}

impl Source {
    pub fn as_str(self) -> &'static str {
        match self {
            Source::Continuous => "continuous",
            Source::PushToTalk => "push-to-talk",
        }
    }
}

pub struct Job {
    pub id: String,
    pub samples: Vec<f32>,
    pub is_final: bool,
    pub source: Source,
    pub started_at: u64,
    pub duration_ms: u64,
}

/// Settings that apply without restarting anything.
#[derive(Clone)]
pub struct LiveConfig {
    pub language: String,
    /// Prompt for continuous speech (vocabulary, wake word).
    pub prompt: Option<String>,
    /// Prompt for push-to-talk, usually the expected command phrases.
    pub push_to_talk_prompt: Option<String>,
    /// Size Whisper's window to the audio (faster). Tiny loops on small windows, so it's off there.
    pub reduced_context: bool,
    pub partials: bool,
    /// dB above the noise floor that counts as speech (sensitivity).
    pub on_db: f32,
    pub silence_ms: u32,
    pub max_utterance_ms: u32,
}

pub trait SegmenterEvents: Send {
    fn level(&self, level: f32, peak: f32, speaking: bool);
    fn mic_silent(&self, silent: bool);
    fn ptt_changed(&self, active: bool);
}

struct Segment {
    id: String,
    samples: Vec<f32>,
    frame_db: Vec<f32>,
    voiced_frames: u32,
    silent_ms: u32,
    since_partial_ms: u32,
    started_at: u64,
}

enum Mode {
    Idle,
    Speaking(Segment),
    PushToTalk { segment: Segment, tail: Option<u32> },
}

pub struct Segmenter<E: SegmenterEvents> {
    resampler: Resampler,
    pending: Vec<f32>,
    pre_roll: VecDeque<Vec<f32>>,
    mode: Mode,
    continuous: bool,
    floor: f32,
    above: u32,
    next_id: u64,
    live: Arc<RwLock<LiveConfig>>,
    jobs: Sender<Job>,
    busy: Arc<AtomicBool>,
    events: E,
    level_events: Arc<AtomicBool>,
    level_ms: u32,
    level_peak: f32,
    level_sum: f32,
    level_frames: u32,
    zero_ms: u32,
    reported_silent: bool,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// dBFS mapped to 0..1 for a level meter (-60 dB = 0).
fn meter(db: f32) -> f32 {
    ((db + 60.0) / 60.0).clamp(0.0, 1.0)
}

impl<E: SegmenterEvents> Segmenter<E> {
    pub fn new(
        continuous: bool,
        live: Arc<RwLock<LiveConfig>>,
        jobs: Sender<Job>,
        busy: Arc<AtomicBool>,
        events: E,
        level_events: Arc<AtomicBool>,
    ) -> Self {
        Self {
            resampler: Resampler::new(TARGET_RATE),
            pending: Vec::new(),
            pre_roll: VecDeque::new(),
            mode: Mode::Idle,
            continuous,
            floor: -60.0,
            above: 0,
            next_id: 0,
            live,
            jobs,
            busy,
            events,
            level_events,
            level_ms: 0,
            level_peak: 0.0,
            level_sum: 0.0,
            level_frames: 0,
            zero_ms: 0,
            reported_silent: false,
        }
    }

    pub fn run(mut self, input: Receiver<SegMsg>) {
        while let Ok(message) = input.recv() {
            match message {
                SegMsg::Format(rate) => {
                    self.resampler = Resampler::new(rate);
                    self.pending.clear();
                }
                SegMsg::Audio(samples) => {
                    let mut resampled = Vec::with_capacity(samples.len());
                    self.resampler.process(&samples, &mut resampled);
                    self.pending.extend_from_slice(&resampled);
                    while self.pending.len() >= FRAME_SAMPLES {
                        let frame: Vec<f32> = self.pending.drain(..FRAME_SAMPLES).collect();
                        self.frame(frame);
                    }
                }
                SegMsg::PttBegin => self.ptt_begin(),
                SegMsg::PttEnd => {
                    if let Mode::PushToTalk { tail, .. } = &mut self.mode {
                        if tail.is_none() {
                            *tail = Some(PTT_TAIL_FRAMES);
                        }
                    }
                }
                SegMsg::SetContinuous(enabled) => {
                    self.continuous = enabled;
                    if !enabled {
                        if let Mode::Speaking(_) = self.mode {
                            self.finish_continuous();
                        }
                    }
                }
                SegMsg::Stop => break,
            }
        }
    }

    fn new_segment(&mut self) -> Segment {
        self.next_id += 1;
        let pre_roll_ms = (self.pre_roll.len() as u32 * FRAME_MS) as u64;
        let mut samples = Vec::with_capacity(FRAME_SAMPLES * 200);
        let mut frame_db = Vec::new();
        for frame in self.pre_roll.drain(..) {
            frame_db.push(rms_dbfs(&frame));
            samples.extend_from_slice(&frame);
        }
        Segment {
            id: format!("u{}", self.next_id),
            samples,
            frame_db,
            voiced_frames: 0,
            silent_ms: 0,
            since_partial_ms: 0,
            started_at: now_ms().saturating_sub(pre_roll_ms),
        }
    }

    fn start_threshold(&self) -> f32 {
        let on_db = self.live.read().map(|live| live.on_db).unwrap_or(10.0);
        (self.floor + on_db).max(START_MIN_DB)
    }

    fn update_floor(&mut self, db: f32) {
        let alpha = if db < self.floor { 0.1 } else { 0.01 };
        self.floor = (self.floor + alpha * (db - self.floor)).clamp(FLOOR_MIN, FLOOR_MAX);
    }

    fn frame(&mut self, frame: Vec<f32>) {
        let db = rms_dbfs(&frame);
        let peak = frame.iter().fold(0.0f32, |max, s| max.max(s.abs()));
        self.track_level(db, peak);

        let threshold = self.start_threshold();
        let on_db = self.live.read().map(|live| live.on_db).unwrap_or(10.0);
        let keep_threshold = self.floor + on_db - 4.0;

        match &mut self.mode {
            Mode::PushToTalk { segment, tail } => {
                segment.frame_db.push(db);
                segment.samples.extend_from_slice(&frame);
                if db > threshold {
                    segment.voiced_frames += 1;
                }
                let done = match tail {
                    Some(left) => {
                        *left = left.saturating_sub(1);
                        *left == 0
                    }
                    None => false,
                };
                let too_long = segment.samples.len() as u32 * 1000 / TARGET_RATE >= PTT_MAX_MS;
                if done || too_long {
                    self.finish_ptt();
                }
            }
            Mode::Idle => {
                if db > threshold {
                    self.above += 1;
                } else {
                    self.above = 0;
                    self.update_floor(db);
                }
                self.pre_roll.push_back(frame);
                while self.pre_roll.len() > PRE_ROLL_FRAMES {
                    self.pre_roll.pop_front();
                }
                if self.continuous && self.above >= START_FRAMES {
                    let mut segment = self.new_segment();
                    segment.voiced_frames = self.above;
                    self.above = 0;
                    self.mode = Mode::Speaking(segment);
                }
            }
            Mode::Speaking(segment) => {
                segment.frame_db.push(db);
                segment.samples.extend_from_slice(&frame);
                segment.since_partial_ms += FRAME_MS;
                if db > keep_threshold {
                    segment.voiced_frames += 1;
                    segment.silent_ms = 0;
                } else {
                    segment.silent_ms += FRAME_MS;
                }

                let (silence_ms, max_ms, partials) = self
                    .live
                    .read()
                    .map(|live| (live.silence_ms, live.max_utterance_ms, live.partials))
                    .unwrap_or((600, 8_000, false));
                let length_ms = segment.samples.len() as u32 * 1000 / TARGET_RATE;

                if segment.silent_ms >= silence_ms {
                    self.finish_continuous();
                } else if length_ms >= max_ms {
                    self.split_continuous();
                } else if partials
                    && length_ms >= PARTIAL_MIN_MS
                    && segment.since_partial_ms >= PARTIAL_INTERVAL_MS
                    && !self.busy.load(Ordering::SeqCst)
                {
                    segment.since_partial_ms = 0;
                    let job = Job {
                        id: segment.id.clone(),
                        samples: segment.samples.clone(),
                        is_final: false,
                        source: Source::Continuous,
                        started_at: segment.started_at,
                        duration_ms: length_ms as u64,
                    };
                    let _ = self.jobs.send(job);
                }
            }
        }
    }

    fn track_level(&mut self, db: f32, peak: f32) {
        // Exact digital silence for a while usually means Windows blocks microphone access.
        if peak == 0.0 {
            self.zero_ms += FRAME_MS;
            if self.zero_ms >= SILENT_MIC_MS && !self.reported_silent {
                self.reported_silent = true;
                self.events.mic_silent(true);
            }
        } else {
            self.zero_ms = 0;
            if self.reported_silent {
                self.reported_silent = false;
                self.events.mic_silent(false);
            }
        }

        if !self.level_events.load(Ordering::Relaxed) {
            return;
        }
        self.level_peak = self.level_peak.max(peak);
        self.level_sum += db;
        self.level_frames += 1;
        self.level_ms += FRAME_MS;
        if self.level_ms >= LEVEL_INTERVAL_MS {
            let average = self.level_sum / self.level_frames.max(1) as f32;
            let peak_db = 20.0 * self.level_peak.max(1e-6).log10();
            let speaking = !matches!(self.mode, Mode::Idle);
            self.events.level(meter(average), meter(peak_db), speaking);
            self.level_ms = 0;
            self.level_peak = 0.0;
            self.level_sum = 0.0;
            self.level_frames = 0;
        }
    }

    fn send_final(&self, segment: Segment, source: Source) {
        if segment.voiced_frames * FRAME_MS < MIN_VOICED_MS {
            return;
        }
        let duration_ms = segment.samples.len() as u64 * 1000 / TARGET_RATE as u64;
        let _ = self.jobs.send(Job {
            id: segment.id,
            samples: segment.samples,
            is_final: true,
            source,
            started_at: segment.started_at,
            duration_ms,
        });
    }

    fn finish_continuous(&mut self) {
        let Mode::Speaking(mut segment) = std::mem::replace(&mut self.mode, Mode::Idle) else {
            return;
        };
        // Keep a short tail of the trailing silence.
        let drop_ms = segment.silent_ms.saturating_sub(TRAILING_KEEP_MS);
        let drop_samples = (drop_ms as usize * TARGET_RATE as usize) / 1000;
        let keep = segment.samples.len().saturating_sub(drop_samples);
        segment.samples.truncate(keep);
        self.above = 0;
        self.send_final(segment, Source::Continuous);
    }

    /// Long monologue: cut at the quietest frame of the last second and keep listening.
    fn split_continuous(&mut self) {
        let Mode::Speaking(segment) = std::mem::replace(&mut self.mode, Mode::Idle) else {
            return;
        };
        let frames = segment.frame_db.len();
        let window = (1000 / FRAME_MS) as usize;
        let start = frames.saturating_sub(window);
        let cut_frame = (start..frames)
            .min_by(|a, b| segment.frame_db[*a].total_cmp(&segment.frame_db[*b]))
            .unwrap_or(frames)
            .max(1);
        let cut = (cut_frame * FRAME_SAMPLES).min(segment.samples.len());

        let rest_samples = segment.samples[cut..].to_vec();
        let rest_db = segment.frame_db[cut_frame.min(frames)..].to_vec();
        let mut first = segment;
        first.samples.truncate(cut);
        first.frame_db.truncate(cut_frame);
        self.send_final(first, Source::Continuous);

        // Only speech counts towards the rest; trailing silence keeps counting towards the end.
        let on_db = self.live.read().map(|live| live.on_db).unwrap_or(10.0);
        let keep_threshold = self.floor + on_db - 4.0;
        let rest_voiced = rest_db.iter().filter(|db| **db > keep_threshold).count() as u32;
        let trailing_silent = rest_db
            .iter()
            .rev()
            .take_while(|db| **db <= keep_threshold)
            .count() as u32;

        self.next_id += 1;
        self.mode = Mode::Speaking(Segment {
            id: format!("u{}", self.next_id),
            samples: rest_samples,
            frame_db: rest_db,
            voiced_frames: rest_voiced,
            silent_ms: trailing_silent * FRAME_MS,
            since_partial_ms: 0,
            started_at: now_ms(),
        });
    }

    fn ptt_begin(&mut self) {
        match self.mode {
            Mode::PushToTalk { .. } => return,
            Mode::Speaking(_) => self.finish_continuous(),
            Mode::Idle => {}
        }
        let segment = self.new_segment();
        self.mode = Mode::PushToTalk {
            segment,
            tail: None,
        };
        self.events.ptt_changed(true);
    }

    fn finish_ptt(&mut self) {
        let Mode::PushToTalk { mut segment, .. } = std::mem::replace(&mut self.mode, Mode::Idle)
        else {
            return;
        };
        self.events.ptt_changed(false);
        self.above = 0;

        // Trim leading and trailing frames below the speech threshold.
        let threshold = self.start_threshold() - 4.0;
        let first = segment.frame_db.iter().position(|db| *db > threshold);
        let last = segment.frame_db.iter().rposition(|db| *db > threshold);
        let (Some(first), Some(last)) = (first, last) else {
            return;
        };
        let pad = 5; // keep 100 ms around the speech
        let from = first.saturating_sub(pad) * FRAME_SAMPLES;
        let to = ((last + 1 + pad) * FRAME_SAMPLES).min(segment.samples.len());
        segment.samples = segment.samples[from.min(to)..to].to_vec();
        segment.voiced_frames = segment.voiced_frames.max((last - first + 1) as u32);
        self.send_final(segment, Source::PushToTalk);
    }
}
