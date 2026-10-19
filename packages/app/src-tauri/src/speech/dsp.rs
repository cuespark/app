//! Small audio helpers: resampling to 16 kHz mono, levels, and WAV encoding for whisper-server.

pub const TARGET_RATE: u32 = 16_000;

/// Streaming resampler: box low-pass (averaging `round(in/16k)` samples) followed by linear
/// interpolation. Good enough for speech recognition, which only needs up to ~8 kHz.
pub struct Resampler {
    step: f64,
    position: f64,
    filtered: Vec<f32>,
    window: Vec<f32>,
    window_index: usize,
    window_sum: f32,
}

impl Resampler {
    pub fn new(input_rate: u32) -> Self {
        let width = ((input_rate as f32 / TARGET_RATE as f32).round() as usize).max(1);
        Self {
            step: input_rate as f64 / TARGET_RATE as f64,
            position: 0.0,
            filtered: Vec::new(),
            window: vec![0.0; width],
            window_index: 0,
            window_sum: 0.0,
        }
    }

    fn low_pass(&mut self, sample: f32) -> f32 {
        if self.window.len() == 1 {
            return sample;
        }
        self.window_sum += sample - self.window[self.window_index];
        self.window[self.window_index] = sample;
        self.window_index = (self.window_index + 1) % self.window.len();
        self.window_sum / self.window.len() as f32
    }

    pub fn process(&mut self, input: &[f32], output: &mut Vec<f32>) {
        if (self.step - 1.0).abs() < f64::EPSILON {
            output.extend_from_slice(input);
            return;
        }

        for &sample in input {
            let filtered = self.low_pass(sample);
            self.filtered.push(filtered);
        }

        while self.position + 1.0 < self.filtered.len() as f64 {
            let index = self.position.floor() as usize;
            let fraction = (self.position - index as f64) as f32;
            output.push(
                self.filtered[index] * (1.0 - fraction) + self.filtered[index + 1] * fraction,
            );
            self.position += self.step;
        }

        let consumed = (self.position.floor() as usize).min(self.filtered.len());
        self.filtered.drain(..consumed);
        self.position -= consumed as f64;
    }
}

/// RMS level in dBFS (silence clamps to -120).
pub fn rms_dbfs(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return -120.0;
    }
    let mean_square = samples.iter().map(|s| s * s).sum::<f32>() / samples.len() as f32;
    (10.0 * mean_square.max(1e-12).log10()).max(-120.0)
}

/// 16 kHz mono PCM s16le WAV, the format whisper-server reads without `--convert`.
pub fn encode_wav(samples: &[f32]) -> Vec<u8> {
    let data_len = (samples.len() * 2) as u32;
    let mut bytes = Vec::with_capacity(44 + data_len as usize);
    bytes.extend_from_slice(b"RIFF");
    bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
    bytes.extend_from_slice(b"WAVEfmt ");
    bytes.extend_from_slice(&16u32.to_le_bytes());
    bytes.extend_from_slice(&1u16.to_le_bytes()); // PCM
    bytes.extend_from_slice(&1u16.to_le_bytes()); // mono
    bytes.extend_from_slice(&TARGET_RATE.to_le_bytes());
    bytes.extend_from_slice(&(TARGET_RATE * 2).to_le_bytes());
    bytes.extend_from_slice(&2u16.to_le_bytes());
    bytes.extend_from_slice(&16u16.to_le_bytes());
    bytes.extend_from_slice(b"data");
    bytes.extend_from_slice(&data_len.to_le_bytes());
    for sample in samples {
        let value = (sample.clamp(-1.0, 1.0) * i16::MAX as f32) as i16;
        bytes.extend_from_slice(&value.to_le_bytes());
    }
    bytes
}
