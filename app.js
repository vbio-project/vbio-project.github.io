(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Theme Toggle (dark default, persisted in localStorage)
  // ---------------------------------------------------------------------------
  const html = document.documentElement;
  const savedTheme = localStorage.getItem("vbio-theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    html.setAttribute("data-theme", savedTheme);
  }

  const themeBtn = document.getElementById("themeToggleBtn");
  themeBtn?.addEventListener("click", () => {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("vbio-theme", next);
  });

  // ---------------------------------------------------------------------------
  // 2. Interactive Quick Start CLI Configurator (vllm.ai inspired)
  // ---------------------------------------------------------------------------
  const QS_MATRIX = {
    cuda12: {
      meta: "NVIDIA CUDA 12 · prebuilt fatbin, no nvcc required",
      note: "Covers Ampere (sm_80), Ada (sm_89), Hopper (sm_90), Blackwell (sm_120), and DGX Spark (sm_121). v0.2 core audited; v0.3 engines & vbio-core are experimental.",
      install: `pip install "vbio-core[prot]"                 # Hub + vProt v0.3.0 (PyPI)
vprot fetch --all                             # SHA-256 verified native binaries
vprot weights setup --engine vprot-rfantibody # upstream download + license notice
vbio info && vbio engines                     # verify GPU, arms & weights`,
      cli: `# Unified Hub CLI (defaults to --fast; add --exact for strict IEEE FP32)
vprot run --engine vprot-rfantibody \\
  --target target.pdb --framework framework.pdb \\
  --design-loops "H1:7,H2:6,H3:5-13" --hotspots "T305,T456" \\
  --num-designs 4 --seqs-per-design 2 --out-dir out_rfab`,
      serve: `# Resident multi-model REST + SSE daemon (CUDA VMM + LruGraphPool)
vprot serve --host 127.0.0.1 --port 8000 \\
  --preload vprot-mpnn,vprot-relax`,
      python: `from vprot import VProtClient

with VProtClient("http://127.0.0.1:8000") as client:
    mpnn = client.inverse_fold(pdb_path="vhh.pdb", model="vprot-mpnn", num_seqs=8, temp=0.1)
    rel  = client.relax(pdb_path="complex.pdb", score=True)`,
    },
    cuda13: {
      meta: "NVIDIA CUDA 13 · prebuilt fatbin (Hopper / Blackwell / DGX Spark)",
      note: "Prebuilt CUDA 13 binaries for x86_64 and aarch64 (GB10 / Grace Blackwell) with static cudart. v0.3 additions are experimental.",
      install: `pip install "vbio-core[prot]"                 # Hub + vProt v0.3.0 (PyPI)
vprot fetch --all --cuda cuda13               # SHA-256 verified CUDA 13 binaries
vprot weights setup --engine vprot-boltzgen
vbio info && vbio engines`,
      cli: `# BoltzGen all-atom binder design (--fast BF16 Tensor Cores)
vprot run --engine vprot-boltzgen \\
  --yaml-path design_spec.yaml \\
  --num-designs 16 --out-dir out_boltzgen`,
      serve: `# Resident serving with CUDA VMM virtualized arena & continuous batching
vprot serve --host 127.0.0.1 --port 8000 \\
  --preload vprot-mpnn,vprot-boltzif,vprot-relax`,
      python: `import vprot

res = vprot.run(
    "vprot-mpnn",
    pdb="vhh.pdb",
    num_seqs=16,
    precision="fast",   # or "exact" for bit-exact IEEE FP32
    out_dir="out_mpnn",
)`,
    },
    metal: {
      meta: "Apple Silicon Metal (M1–M4) · Xcode Command Line Tools only",
      note: "Uses unified memory + MTLMathModeSafe (--exact) and Metal Performance Shaders (--fast). v0.2 core verified; expanded v0.3 Metal engines are experimental.",
      install: `git clone --recursive https://github.com/vbio-project/vprot.git && cd vprot
pip install -e ".[dev]"
bash vprot/_build/build_ext.sh --with-vprot-bins
vprot weights setup --engine vprot-mpnn
vprot info                                    # verifies Apple Silicon Metal backend`,
      cli: `# Run native Metal ProteinMPNN + GPU Amber99SB relax locally on macOS
vprot run --engine vprot-mpnn --pdb vhh.pdb --num-seqs 16 --out-dir out_mpnn
vprot run --engine vprot-relax --pdb complex.pdb --score --out-dir out_relax`,
      serve: `# Local resident Metal server on Apple Silicon unified memory
vprot serve --host 127.0.0.1 --port 8000 \\
  --preload vprot-mpnn,vprot-relax`,
      python: `from vprot import VProtClient

with VProtClient("http://127.0.0.1:8000") as client:
    # Identical Python client across CUDA and Apple Silicon Metal
    out = client.inverse_fold(pdb_path="vhh.pdb", model="vprot-mpnn", num_seqs=8)`,
    },
    rocm: {
      meta: "AMD ROCm / HIP · Experimental (v0.3, build from source)",
      note: "Experimental AMD ROCm/HIP backend targeting CDNA1 (MI100 gfx908), CDNA2 (MI210 gfx90a), CDNA3 (MI300X gfx942), and RDNA3 (gfx1100) using the exact same .cudw weights.",
      install: `# Experimental AMD ROCm / HIP backend (vProt v0.3 — build from source)
git clone --recursive https://github.com/vbio-project/vprot.git && cd vprot
pip install "vbio-core" && pip install -e .
bash vprot/_build/build_ext.sh --rocm --all`,
      cli: `# Identical CLI interface across CUDA, Metal, and upcoming ROCm builds
vprot run --engine vprot-mpnn --pdb vhh.pdb --num-seqs 8 --out-dir out_mpnn`,
      serve: `# Identical resident serving interface across GPU backends
vprot serve --host 127.0.0.1 --port 8000 --preload vprot-mpnn`,
      python: `from vprot import VProtClient

# Same client & REST/SSE API regardless of NVIDIA, Apple, or AMD backend
with VProtClient("http://127.0.0.1:8000") as client:
    health = client.health()`,
    },
  };

  let curPlatform = "cuda12";
  let curWorkflow = "install";

  const qsCodeBlock = document.getElementById("qsCodeBlock");
  const qsCodeLang = document.getElementById("qsCodeLang");
  const qsFootnote = document.getElementById("qsFootnote");
  const copyBtn = document.getElementById("copyCodeBtn");

  function renderQuickStart() {
    const p = QS_MATRIX[curPlatform];
    const langPrefix = curWorkflow === "python" ? "python" : "bash";
    qsCodeLang.textContent = `${langPrefix} · ${p.meta}`;
    qsCodeBlock.textContent = p[curWorkflow];
    qsFootnote.textContent = p.note;
  }

  document.querySelectorAll("[data-platform]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));
    btn.addEventListener("click", () => {
      curPlatform = btn.dataset.platform;
      document.querySelectorAll("[data-platform]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderQuickStart();
    });
  });

  document.querySelectorAll("[data-workflow]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));
    btn.addEventListener("click", () => {
      curWorkflow = btn.dataset.workflow;
      document.querySelectorAll("[data-workflow]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderQuickStart();
    });
  });

  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(qsCodeBlock.textContent || "");
      copyBtn.textContent = "Copied ✓";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1500);
    } catch {
      copyBtn.textContent = "Copy failed";
    }
  });

  renderQuickStart();

  // ---------------------------------------------------------------------------
  // 3. Modality Filter Tabs (openscienceinfra.com inspired)
  // ---------------------------------------------------------------------------
  const filterTabs = document.querySelectorAll(".filter-tab");
  const engineCards = document.querySelectorAll(".engine-card");

  function applyEngineFilter(category) {
    filterTabs.forEach((t) => t.classList.toggle("active", t.dataset.filter === category));
    engineCards.forEach((card) => {
      const show = category === "all" || card.dataset.category === category;
      card.classList.toggle("is-hidden", !show);
    });
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => applyEngineFilter(tab.dataset.filter));
  });

  document.querySelectorAll("[data-jump-filter]").forEach((link) => {
    link.addEventListener("click", () => applyEngineFilter(link.dataset.jumpFilter));
  });

  // ---------------------------------------------------------------------------
  // 4. Works Together Pipeline Switcher (openscienceinfra.com inspired)
  // ---------------------------------------------------------------------------
  const PIPELINES = {
    rfantibody: [
      { stage: "STAGE 01", name: "vprot-rfdiff", role: "Zero-DGL SE(3) Antibody Backbone Diffusion", desc: "Generates variable-length CDR loops directly on target epitopes with CUDA Graphs & resident weights.", io: ".pdb + hotspots → .qv Quiver stream · 0.00018 Å FP32" },
      { stage: "STAGE 02", name: "vprot-mpnn", role: "Fused Inverse Folding", desc: "Designs CDR sequences at up to 9,444 seq/s (CUDA) / 1,523 seq/s (Metal) with bit-exact FP32 greedy parity.", io: ".qv backbones → threaded sequences · 0.0 diff" },
      { stage: "STAGE 03", name: "vprot-rf2", role: "Resident RF2_Ab Structure Validation", desc: "Predicts antibody-antigen complex structure & interface confidence (pLDDT / i_pAE) without reloading weights.", io: "sequences → ranked complexes · 2.33% = 2.33% hit parity" },
      { stage: "STAGE 04", name: "vprot-relax", role: "Native GPU Amber99SB Relaxation", desc: "Removes steric clashes and computes interface biophysics in ~93 ms GPU / ~256 ms Metal with zero PyRosetta.", io: "complex .pdb → relaxed .pdb + dSASA / SC / H-bonds" },
    ],
    boltzgen: [
      { stage: "STAGE 01", name: "BoltzGen Pairformer Trunk", role: "Recycled 64-Block All-Atom Conditioning", desc: "Computes single & pair representations with fused triangle attention and 4.93× speedup over upstream PyTorch.", io: "design YAML + target .cif → trunk embeddings" },
      { stage: "STAGE 02", name: "Batched All-Atom EDM", role: "24-Layer Diffusion Module", desc: "Runs batched 500-step denoising at 6.75× speedup (up to 1,831 designs/min at B=16) with 0.00029 Å FP32 parity.", io: "embeddings → all-atom coordinates · 0% Cα clashes" },
      { stage: "STAGE 03", name: "vprot-boltzif", role: "All-Atom Inverse Folding", desc: "Native fused BoltzIF sequence design with statistically matched Shannon entropy (KS p = 0.174).", io: "all-atom coords → designed sequences" },
      { stage: "STAGE 04", name: "vprot-boltz2 / vprot-af2", role: "Resident Refolding Verification", desc: "In-silico structure prediction through persistent VRAM daemons with matched ipTM (MWU p = 0.989).", io: "sequences → refolded pLDDT / ipTM / scRMSD" },
    ],
    germinal: [
      { stage: "STAGE 01", name: "vprot-bindcraft2 _core", role: "Differentiable AF2-Multimer Hallucination", desc: "Backpropagates directly through native CUDA/Metal AF2 kernels via nanobind & XLA FFI (3.41×–4.67× vs JAX).", io: "target + framework → optimized CDR logits" },
      { stage: "STAGE 02", name: "vprot-abmpnn", role: "Multi-State Antibody Sequence Design", desc: "Tied single- and multi-target sequence optimization at 13.2× per-trajectory speedup via resident HTTP.", io: "hallucinated backbone → redesigned CDR sequences" },
      { stage: "STAGE 03", name: "Resident AF2 Co-Fold", role: "Blind Complex Refolding", desc: "Independent multimer refolding verifying pDockQ2 parity (0.0107 vs 0.0107, MWU p = 0.978).", io: "candidate sequences → blind complex .pdb" },
      { stage: "STAGE 04", name: "vprot-relax", role: "PyRosetta-Free Biophysics Filter", desc: "Native GPU Amber99SB relaxation and interface scoring with 78% zero-clash rate and zero PyRosetta license.", io: "complex → Amber99SB energy + dSASA / SC / H-bonds" },
    ],
    serve: [
      { stage: "STAGE 01", name: "vprot serve", role: "Single Loopback-Hardened REST + SSE Daemon", desc: "Hosts multiple protein engines behind one HTTP server with CSRF Origin and DNS-rebinding Host checks.", io: "JSON / SSE over 127.0.0.1 · VProtClient SDK" },
      { stage: "STAGE 02", name: "ModelPool & CUDA VMM", role: "Resident Weights + Physical Page Trimming", desc: "Tracks VRAM budgets, evicts LRU idle models cleanly, and reclaims 596 MiB of scratch pages via CUDA VMM.", io: "0.00 MiB/min drift across 1,000-request soaks" },
      { stage: "STAGE 03", name: "Length-Bucketed Batcher", role: "Continuous Coalescing & LruGraphPool", desc: "Coalesces concurrent requests (up to 8/8) and replays captured CUDA Graphs with minimal launch latency.", io: "7.81×–13.51× throughput vs cold CLI" },
      { stage: "STAGE 04", name: "Any Native Backend", role: "Shared IPC Across CUDA, Metal & ROCm", desc: "Identical client code and .cudw weights work across NVIDIA datacenters, Apple Silicon laptops, and AMD GPUs.", io: "vprot-mpnn · vprot-boltzif · vprot-relax · fold workers" },
    ],
  };

  const stageGrid = document.getElementById("stageGrid");

  function renderPipeline(key) {
    const stages = PIPELINES[key] || PIPELINES.rfantibody;
    stageGrid.innerHTML = stages
      .map(
        (s) => `
      <article class="stage-card">
        <div class="stage-top mono">
          <span>${s.stage}</span>
          <span>${s.role}</span>
        </div>
        <h3>${s.name}</h3>
        <p>${s.desc}</p>
        <div class="stage-io mono">${s.io}</div>
      </article>`
      )
      .join("");
  }

  document.querySelectorAll("[data-pipeline]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-pipeline]").forEach((b) => b.classList.toggle("active", b === btn));
      renderPipeline(btn.dataset.pipeline);
    });
  });

  renderPipeline("rfantibody");

  // ---------------------------------------------------------------------------
  // 5. Benchmarks View Switcher + Chart Lightbox
  // ---------------------------------------------------------------------------
  document.querySelectorAll("[data-bench]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.bench;
      document.querySelectorAll("[data-bench]").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".bench-panel").forEach((p) => {
        p.classList.toggle("active", p.id === `bench-${target}`);
      });
    });
  });

  const lbBackdrop = document.getElementById("lightboxBackdrop");
  const lbImg = document.getElementById("lightboxImg");
  const lbCaption = document.getElementById("lightboxCaption");
  const lbClose = document.getElementById("lightboxClose");

  function closeLightbox() {
    lbBackdrop.hidden = true;
  }

  document.querySelectorAll(".chart-card").forEach((card) => {
    card.addEventListener("click", () => {
      const img = card.querySelector("img");
      const title = card.querySelector("figcaption strong")?.textContent || "";
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      lbCaption.textContent = title;
      lbBackdrop.hidden = false;
    });
  });

  lbClose?.addEventListener("click", closeLightbox);
  lbBackdrop?.addEventListener("click", (e) => {
    if (e.target === lbBackdrop) closeLightbox();
  });

  // ---------------------------------------------------------------------------
  // 6. Scroll-Linked Philosophy Word Reveal (openscienceinfra.com inspired)
  // ---------------------------------------------------------------------------
  const manifesto = document.getElementById("manifestoText");
  if (manifesto) {
    const words = manifesto.textContent.trim().split(/\s+/);
    manifesto.innerHTML = words.map((w) => `<span class="manifesto-word">${w} </span>`).join("");
    const wordEls = Array.from(manifesto.querySelectorAll(".manifesto-word"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function updateManifesto() {
      if (reduced) {
        wordEls.forEach((el) => el.classList.add("lit"));
        return;
      }
      const rect = manifesto.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.65)));
      const litCount = Math.round(progress * wordEls.length);
      wordEls.forEach((el, idx) => el.classList.toggle("lit", idx < litCount));
    }

    window.addEventListener("scroll", updateManifesto, { passive: true });
    updateManifesto();
  }

  // ---------------------------------------------------------------------------
  // 7. Global Command Palette (⌘K / Ctrl+K)
  // ---------------------------------------------------------------------------
  const CMD_ITEMS = [
    { title: "Quick Start — CUDA 12 / 13 / Metal / ROCm", sub: "Interactive CLI & Python install generator", cat: "SECTION", href: "#quick-start" },
    { title: "vprot-rfantibody", sub: "Zero-DGL 3-stage antibody design · 0.00018 Å FP32", cat: "ENGINE", href: "#engines", filter: "design" },
    { title: "vprot-boltzgen", sub: "All-atom Pairformer + 6.75× EDM diffusion · 1,831/min", cat: "ENGINE", href: "#engines", filter: "design" },
    { title: "vprot-mpnn / AbMPNN / BoltzIF", sub: "Bit-exact FP32 inverse folding · 9,444 seq/s CUDA", cat: "ENGINE", href: "#engines", filter: "invfold" },
    { title: "vprot-bindcraft2", sub: "Differentiable AF2 hallucination · XLA FFI", cat: "ENGINE", href: "#engines", filter: "design" },
    { title: "vprot-germinal & germinal-multi", sub: "100% PyRosetta-free antibody hallucination · 3.41×–4.67×", cat: "ENGINE", href: "#engines", filter: "design" },
    { title: "vprot-relax", sub: "Zero-dependency GPU Amber99SB relaxer · 93 ms CUDA", cat: "ENGINE", href: "#engines", filter: "structure" },
    { title: "vDNA (Coming Soon)", sub: "Native GPU inference engine for genomic foundation models", cat: "GENOMICS", href: "#engines", filter: "genomics" },
    { title: "End-to-End Pipelines (Works Together)", sub: "RFantibody, BoltzGen, Germinal, and vprot serve tracks", cat: "SECTION", href: "#pipelines" },
    { title: "4-Arch Verified Benchmarks & Oracle Parity", sub: "A100, L40S, H200, RTX PRO 6000 sealed results", cat: "BENCHMARKS", href: "#benchmarks" },
    { title: "Hardware Compatibility Matrix", sub: "NVIDIA CUDA, Apple Silicon Metal, AMD ROCm", cat: "SECTION", href: "#hardware" },
    { title: "vProt Documentation", sub: "vprot.vbio.dev", cat: "EXTERNAL ↗", href: "https://vprot.vbio.dev/", external: true },
    { title: "vProt on GitHub", sub: "github.com/vbio-project/vprot", cat: "EXTERNAL ↗", href: "https://github.com/vbio-project/vprot", external: true },
  ];

  const cmdBackdrop = document.getElementById("cmdBackdrop");
  const cmdInput = document.getElementById("cmdInput");
  const cmdList = document.getElementById("cmdList");
  const openCmdBtn = document.getElementById("openCmdBtn");

  let filteredCmds = [...CMD_ITEMS];
  let selectedIdx = 0;

  function renderCmdList() {
    cmdList.innerHTML = filteredCmds
      .map(
        (item, idx) => `
      <button type="button" class="cmd-item ${idx === selectedIdx ? "selected" : ""}" data-cmd-idx="${idx}" role="option">
        <div>
          <strong>${item.title}</strong>
          <span>${item.sub}</span>
        </div>
        <span class="cmd-cat">${item.cat}</span>
      </button>`
      )
      .join("");
  }

  function openCmd() {
    cmdBackdrop.hidden = false;
    cmdInput.value = "";
    filteredCmds = [...CMD_ITEMS];
    selectedIdx = 0;
    renderCmdList();
    setTimeout(() => cmdInput.focus(), 10);
  }

  function closeCmd() {
    cmdBackdrop.hidden = true;
  }

  function executeCmd(item) {
    if (!item) return;
    closeCmd();
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (item.filter) applyEngineFilter(item.filter);
    const target = document.querySelector(item.href);
    target?.scrollIntoView({ behavior: "smooth" });
  }

  openCmdBtn?.addEventListener("click", openCmd);
  cmdBackdrop?.addEventListener("click", (e) => {
    if (e.target === cmdBackdrop) closeCmd();
  });

  cmdInput?.addEventListener("input", () => {
    const q = cmdInput.value.trim().toLowerCase();
    filteredCmds = CMD_ITEMS.filter(
      (it) => it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)
    );
    selectedIdx = 0;
    renderCmdList();
  });

  cmdList?.addEventListener("click", (e) => {
    const btn = e.target.closest(".cmd-item");
    if (!btn) return;
    executeCmd(filteredCmds[Number(btn.dataset.cmdIdx)]);
  });

  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdBackdrop.hidden) openCmd();
      else closeCmd();
      return;
    }
    if (e.key === "Escape") {
      if (!lbBackdrop.hidden) closeLightbox();
      if (!cmdBackdrop.hidden) closeCmd();
      return;
    }
    if (!cmdBackdrop.hidden) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % Math.max(1, filteredCmds.length);
        renderCmdList();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + Math.max(1, filteredCmds.length)) % Math.max(1, filteredCmds.length);
        renderCmdList();
      } else if (e.key === "Enter") {
        e.preventDefault();
        executeCmd(filteredCmds[selectedIdx]);
      }
    }
  });
  // ---------------------------------------------------------------------------
  // 8. Live GitHub Stars & Forks (cached 10 min in sessionStorage)
  // ---------------------------------------------------------------------------
  (async () => {
    const CACHE_KEY = "vbio-gh-vprot-stats";
    const TTL_MS = 10 * 60 * 1000;

    function applyStats(stars, forks) {
      if (typeof stars === "number") {
        document.querySelectorAll("[data-gh-stars]").forEach((el) => {
          el.textContent = stars.toLocaleString();
        });
      }
      if (typeof forks === "number") {
        document.querySelectorAll("[data-gh-forks]").forEach((el) => {
          el.textContent = forks.toLocaleString();
        });
      }
    }

    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (cached && Date.now() - cached.ts < TTL_MS) {
        applyStats(cached.stars, cached.forks);
        return;
      }
      const resp = await fetch("https://api.github.com/repos/vbio-project/vprot", {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (typeof data.stargazers_count === "number" && typeof data.forks_count === "number") {
        applyStats(data.stargazers_count, data.forks_count);
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ stars: data.stargazers_count, forks: data.forks_count, ts: Date.now() })
        );
      }
    } catch {
      // Fall back silently to static verified values in HTML
    }
  })();
})();
