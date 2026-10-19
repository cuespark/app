//! Pinned whisper.cpp runtime and Whisper models (multilingual ggml files), with checksums.

pub const RUNTIME_TAG: &str = "b5454";
pub const RUNTIME_URL: &str =
    "https://github.com/ggml-org/whisper.cpp/releases/download/b5454/whisper-bin-x64.zip";
pub const RUNTIME_SIZE: u64 = 8_928_640;
pub const RUNTIME_SHA256: &str = "6ba69e3482d7826214f90a6a9c84ca07782aec1e1d0c6a7c30c994fd5d816ccb";

const MODEL_BASE_URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main";

pub struct ModelSpec {
    pub id: &'static str,
    pub file: &'static str,
    pub label: &'static str,
    pub size: u64,
    pub sha256: &'static str,
    /// `fastest` | `fast` | `balanced` | `accurate`
    pub tier: &'static str,
}

impl ModelSpec {
    pub fn url(&self) -> String {
        format!("{MODEL_BASE_URL}/{}", self.file)
    }
}

pub const MODELS: &[ModelSpec] = &[
    ModelSpec {
        id: "tiny-q5_1",
        file: "ggml-tiny-q5_1.bin",
        label: "Tiny",
        size: 32_152_673,
        sha256: "818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7",
        tier: "fastest",
    },
    ModelSpec {
        id: "base-q5_1",
        file: "ggml-base-q5_1.bin",
        label: "Base",
        size: 59_707_625,
        sha256: "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
        tier: "fast",
    },
    ModelSpec {
        id: "base",
        file: "ggml-base.bin",
        label: "Base (full precision)",
        size: 147_951_465,
        sha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
        tier: "fast",
    },
    ModelSpec {
        id: "small-q5_1",
        file: "ggml-small-q5_1.bin",
        label: "Small",
        size: 190_085_487,
        sha256: "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb",
        tier: "balanced",
    },
    ModelSpec {
        id: "small",
        file: "ggml-small.bin",
        label: "Small (full precision)",
        size: 487_601_967,
        sha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
        tier: "balanced",
    },
    ModelSpec {
        id: "medium-q8_0",
        file: "ggml-medium-q8_0.bin",
        label: "Medium",
        size: 823_369_779,
        sha256: "42a1ffcbe4167d224232443396968db4d02d4e8e87e213d3ee2e03095dea6502",
        tier: "accurate",
    },
    ModelSpec {
        id: "large-v3-turbo-q8_0",
        file: "ggml-large-v3-turbo-q8_0.bin",
        label: "Large v3 Turbo",
        size: 874_188_075,
        sha256: "317eb69c11673c9de1e1f0d459b253999804ec71ac4c23c17ecf5fbe24e259a1",
        tier: "accurate",
    },
];

pub fn find_model(id: &str) -> Option<&'static ModelSpec> {
    MODELS.iter().find(|model| model.id == id)
}

fn logical_cores() -> usize {
    std::thread::available_parallelism()
        .map(|count| count.get())
        .unwrap_or(4)
}

/// Small runs live on 8+ logical cores; slower machines get Base.
pub fn recommended_model_id() -> &'static str {
    if logical_cores() >= 8 {
        "small-q5_1"
    } else {
        "base-q5_1"
    }
}

/// Half the cores, 2–6, leaving room for the game and OBS.
pub fn default_threads() -> u32 {
    (logical_cores() / 2).clamp(2, 6) as u32
}
