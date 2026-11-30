/** The public demo: verify a stored or uploaded FlashProve proof in a dedicated worker (RFC-0007). */

import { checkAcceptance, createVerifier } from "../host/browser.js";
import type { AcceptanceExpectations, AcceptanceRule, BrowserVerifier, VerifyResult } from "../host/browser.js";

type Fixture = Readonly<{
  id: string; title: string; summary: string; expect: string; policyArgs: readonly string[];
  policy: AcceptanceExpectations["policy"]; files: readonly Readonly<{ path: string; sha256: string; bytes: number }>[];
}>;
type Manifest = Readonly<{
  schema: 1; upstreamCommit: string; moduleSha256: string; build: string; version: string;
  releaseFingerprint: string; fixtures: readonly Fixture[];
}>;
type Files = Map<string, Uint8Array>;
type Case = Readonly<{ label: string; files: Files; id: string; policy: AcceptanceExpectations["policy"]; provenance: string }>;

const RULES: readonly (readonly [AcceptanceRule, string])[] = [
  ["verifier", "Trusted module and source build"],
  ["files", "Request and token are the bytes you hold"],
  ["id", "Commitment ID passed and printed back"],
  ["verdict", "Exit 0 with the expected last line"],
  ["coverage", "Range, tokens, y and policy as expected"],
  ["work", "Proof-of-work lines consistent with your choice"],
  ["commitment", "Pinned commitment wording, theorem accepted"],
  ["completion", "Reply completeness (not required here)"],
];
const TAMPERED = "tampered";
const REQUIRED = ["/config/policy.txt", "/config/KL.bin", "/config/layout.txt", "/ivk/key.bin", "/example.req", "/example.y", "/example.proof"];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $<HTMLParagraphElement>("status");
const button = $<HTMLButtonElement>("verify");
const results = $<HTMLDivElement>("results");
const progress = $<HTMLDivElement>("progress").firstElementChild as HTMLDivElement;

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (bytes: Uint8Array) => hex(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));
const decode = (bytes: Uint8Array | undefined) => bytes ? new TextDecoder().decode(bytes).trim() : "";
const words = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: Math.floor(bytes.length / 4) }, (_, index) => view.getUint32(index * 4, true));
};
const mib = (bytes: number) => bytes >= 1 << 20 ? `${(bytes / (1 << 20)).toFixed(1)} MiB` : `${(bytes / 1024).toFixed(1)} KiB`;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function rows(list: HTMLElement, entries: readonly (readonly [string, string])[]) {
  list.replaceChildren(...entries.flatMap(([term, value]) => [element("dt", { textContent: term }), element("dd", { textContent: value })]));
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** Load the manifest, module, worker and every stored proof while online, checking each digest. */
async function preload() {
  const manifest = await (await fetch("manifest.json")).json() as Manifest;
  if (manifest.schema !== 1) throw new Error("unsupported manifest");
  const total = 2 + manifest.fixtures.reduce((sum, fixture) => sum + fixture.files.length, 0);
  let done = 0;
  const step = () => { progress.style.width = `${(++done / total) * 100}%`; };
  const wasm = await fetchBytes("cp_verify.wasm"); step();
  const worker = await fetchBytes("worker.js"); step();
  const stored = new Map<string, Files>();
  for (const fixture of manifest.fixtures) {
    const files: Files = new Map();
    for (const file of fixture.files) {
      const bytes = await fetchBytes(`fixtures/${fixture.id}/${file.path}`);
      if (await sha256(bytes) !== file.sha256) throw new Error(`${fixture.id}/${file.path} does not match the manifest`);
      files.set(`/${file.path}`, bytes);
      step();
    }
    stored.set(fixture.id, files);
  }
  // Blob URLs keep the module and worker reachable without the network after this point.
  const verifier = createVerifier({
    moduleUrl: URL.createObjectURL(new Blob([wasm as Uint8Array<ArrayBuffer>], { type: "application/wasm" })),
    moduleSha256: manifest.moduleSha256,
    workerUrl: URL.createObjectURL(new Blob([worker as Uint8Array<ArrayBuffer>], { type: "text/javascript" })),
  });
  return { manifest, stored, verifier };
}

/** The stored exact-match proof with one byte of the proof flipped: the verifier must reject it. */
function tampered(files: Files): Files {
  const copy = new Map(files);
  const proof = files.get("/example.proof")!.slice();
  proof[Math.floor(proof.length / 2)] ^= 0x01;
  copy.set("/example.proof", proof);
  return copy;
}

const MARK = { pass: "M5 14l5 5L21 6", fail: "M6 6l14 14M20 6L6 20" };
const svg = (tag: string, attrs: Record<string, string>) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

/** Without a record, show what was asked of the verifier, read from the files you hold. */
function asked(run: Case): [string, string][] {
  const request = run.files.get("/example.req");
  const req = request ? words(request) : [];
  const T = req.length - 2, r = req[T], e = req[T + 1];
  const rows: [string, string][] = [["Record", "none: the verifier prints result-v1 only at exit 0 or 14"]];
  if (T > 0 && r !== undefined && e !== undefined) {
    rows.push(["Asked to check", r === T - 1 ? "only the next token y" : `positions ${r + 1}..${Math.min(e, T - 1)}${e === T ? " and the next token y" : ""}`]);
    rows.push(["Request window", `r=${r}, e=${e}, T=${T}`]);
  }
  rows.push(["Policy asked", run.policy.kind === "clipped-gap" ? `clipped gap (C=${run.policy.C}, θ=${run.policy.theta}, cap=${run.policy.cap})` : "exact match"]);
  rows.push(["Commitment", run.id ? `${run.id.slice(0, 16)}…` : "none given"]);
  return rows;
}

function render(manifest: Manifest, run: Case, result: VerifyResult, elapsedMs: number) {
  const record = result.resultV1;
  const verdict = result.verdict;
  const kind = verdict === "YES" || verdict === "WITHIN LIMITS" ? "ok" : verdict === "NO" ? "no" : "warn";
  $("grade").className = `grade ${kind}`;
  const stamp = $("badge");
  stamp.textContent = verdict === "WITHIN LIMITS" ? "Within limits" : verdict === "NOT-A-VERIFICATION" ? "Not a verification" : verdict ?? "No verdict";
  stamp.className = `stamp${stamp.textContent.length > 4 ? " small" : ""}`;
  void stamp.offsetWidth; // restart the slam for every new verdict
  stamp.classList.add("landed");
  $("headline").textContent = verdict === "YES" ? "Proof verified"
    : verdict === "WITHIN LIMITS" ? "Proof verified within the policy's limits"
    : verdict === "NO" ? "Proof rejected"
    : verdict === "NOT CHECKED" ? "Not checked" : verdict === "NOT-A-VERIFICATION" ? "Not a verification" : "No verdict";
  $("verdict-line").textContent = result.stdoutLines.at(-1) ?? "(no output)";
  $("exit").textContent = String(result.exitCode);
  $("elapsed").textContent = `${(elapsedMs / 1000).toFixed(1)} s`;
  $("failure").textContent = result.failure ?? "none";

  rows($("coverage"), record ? [
    ["Claim", record.claim],
    ["Checked tokens", record.tokens === "none" ? "only the next token y" : `positions ${record.tokens}`],
    ["Next token y", record.y === "yes" ? "covered" : "not covered"],
    ["Request window", `r=${record.r}, e=${record.e}, T=${record.T}`],
    ["Policy", record.policy === "clipped-gap" ? `clipped gap (C=${record.C}, θ=${record.theta}, cap=${record.cap})` : "exact match"],
    ["Proof of work", record.work === "0" ? "none counted" : `up to ${record.work} bits in ${record["work-rounds"]} rounds`],
    ["Commitment", `${record.id.slice(0, 16)}…`],
  ] : asked(run));

  const request = run.files.get("/example.req"), token = run.files.get("/example.y");
  const req = request ? words(request) : [];
  const T = req.length - 2;
  let failed: readonly AcceptanceRule[] = RULES.map(([rule]) => rule);
  let note = "Not accepted.";
  try {
    const decision = checkAcceptance(result, {
      verifier: { moduleSha256: manifest.moduleSha256, build: manifest.build },
      files: { request: request ?? new Uint8Array(), token: token ?? new Uint8Array() },
      id: run.id, coverage: { r: req[T] ?? 0, e: req[T + 1] ?? 1, T: Math.max(T, 1), requireY: req[T + 1] === T },
      policy: run.policy, allowProofOfWork: true, acceptTheoremOnCodes: true, completion: { kind: "partial" },
    });
    failed = decision.accepted ? [] : decision.failed;
    note = decision.accepted ? "Accepted: all eight points hold." : `Not accepted. Failed: ${decision.failed.join(", ")}.`;
  } catch (error) {
    note = `Not evaluated: ${error instanceof Error ? error.message : String(error)}`;
  }
  const acceptance = $("acceptance");
  acceptance.className = failed.length ? "rejected" : "accepted";
  acceptance.textContent = note;
  const rules = $("rules");
  rules.classList.remove("drawing");
  rules.replaceChildren(...RULES.map(([rule, text], index) => {
    const ok = !failed.includes(rule);
    const mark = svg("svg", { viewBox: "0 0 26 26", role: "img", "aria-label": ok ? "passed" : "failed" });
    mark.append(svg("path", { d: ok ? MARK.pass : MARK.fail }));
    const item = element("li", { className: ok ? "pass" : "fail" }, mark, element("span", {}, text, element("small", { textContent: rule })));
    item.style.setProperty("--i", String(index));
    return item;
  }));
  void rules.offsetWidth;
  rules.classList.add("drawing");

  $("stdout").textContent = new TextDecoder().decode(result.stdout) + (result.stderr.length ? `\n--- stderr ---\n${new TextDecoder().decode(result.stderr)}` : "");
  $("record").replaceChildren(...(record ? Object.entries(record) : [["record", "none"]]).map(([key, value]) =>
    element("tr", {}, element("td", { textContent: key }), element("td", { textContent: value }))));
  rows($("provenance"), [
    ["Input", run.provenance],
    ["Module SHA-256", manifest.moduleSha256],
    ["Source build", manifest.build],
    ["FlashProve", manifest.upstreamCommit],
  ]);
}

async function main() {
  let loaded: Awaited<ReturnType<typeof preload>>;
  try {
    loaded = await preload();
  } catch (error) {
    status.textContent = `The page could not load the verifier: ${error instanceof Error ? error.message : String(error)}`;
    return;
  }
  const { manifest, stored, verifier }: { manifest: Manifest; stored: Map<string, Files>; verifier: BrowserVerifier } = loaded;
  $("module-chip").textContent = manifest.moduleSha256.slice(0, 12);
  $("release-version").textContent = `v${manifest.version}`;
  $("release-fingerprint").textContent = manifest.releaseFingerprint;
  $("footer-module").textContent = manifest.moduleSha256.slice(0, 16);
  $("footer-upstream").textContent = manifest.upstreamCommit.slice(0, 12);

  // Tabs: the stored proofs, a tampered copy of the first, and your own.
  const exact = manifest.fixtures[0];
  const flipped = Math.floor(stored.get(exact.id)!.get("/example.proof")!.length / 2);
  const options = [
    ...manifest.fixtures.map(fixture => ({ value: fixture.id, title: fixture.title, note: fixture.expect.replace("expect ", "") })),
    { value: TAMPERED, title: "Tampered", note: "NO" },
    { value: "custom", title: "Your proof", note: "upload" },
  ];
  $("choices").replaceChildren(...options.map((option, index) => element("label", { className: "tab" },
    element("input", { type: "radio", name: "fixture", value: option.value, checked: index === 0 }),
    option.title, element("small", { textContent: option.note }))));
  $<HTMLFieldSetElement>("fixtures").disabled = false;
  const showSheet = () => {
    const choice = (document.querySelector("input[name=fixture]:checked") as HTMLInputElement).value;
    $("published-panel").hidden = choice === "custom";
    $("custom-panel").hidden = choice !== "custom";
    $("verify-label").textContent = choice === "custom" ? "Verify your proof" : "Verify this proof";
    if (choice === "custom") return;
    const fixture = choice === TAMPERED ? exact : manifest.fixtures.find(item => item.id === choice)!;
    const files = stored.get(fixture.id)!;
    const req = words(files.get("/example.req")!);
    const T = req.length - 2, r = req[T], e = req[T + 1];
    const tokens = r === T - 1 ? "only the next token y" : `positions ${r + 1}..${Math.min(e, T - 1)}${e === T ? " and the next token y" : ""}`;
    const size = [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);
    const proof = files.get("/example.proof")!;
    $("sheet-title").textContent = choice === TAMPERED ? "One flipped byte" : fixture.title;
    $("sheet-summary").textContent = choice === TAMPERED
      ? `The ${exact.title.toLowerCase()} proof with a single bit changed in the middle of the proof file. Everything else is identical.`
      : fixture.summary;
    const expect = element("span", { className: `expect ${choice === TAMPERED ? "fail" : "pass"}`, textContent: choice === TAMPERED ? "NO" : fixture.expect.replace("expect ", "") });
    const facts = $("sheet-facts");
    facts.replaceChildren(...([
      ["Checks", tokens],
      ["Policy", fixture.policy.kind === "clipped-gap" ? `clipped gap, C=${fixture.policy.C}, θ=${fixture.policy.theta}, cap=${fixture.policy.cap}` : "exact match"],
      ...(choice === TAMPERED ? [["Changed", `byte ${flipped.toLocaleString("en")} of example.proof: 0x${proof[flipped].toString(16).padStart(2, "0")} → 0x${(proof[flipped] ^ 1).toString(16).padStart(2, "0")}`]] : []),
      ["Files", `${files.size} files, ${mib(size)}, from examples/${fixture.id}`],
    ] as [string, string][]).flatMap(([term, value]) => [element("dt", { textContent: term }), element("dd", { textContent: value })]),
    element("dt", { textContent: "Expect" }), element("dd", {}, expect));
  };
  for (const input of document.querySelectorAll<HTMLInputElement>("input[name=fixture]")) input.addEventListener("change", showSheet);
  showSheet();

  // Your proof: uploaded files override a stored commitment's files.
  const base = $<HTMLSelectElement>("base");
  base.replaceChildren(...manifest.fixtures.map(fixture => element("option", { value: fixture.id, textContent: `${fixture.title} (examples/${fixture.id})` })),
    element("option", { value: "", textContent: "Nothing: I supply every file" }));
  const commitment = $<HTMLInputElement>("commitment");
  const uploaded: Files = new Map();
  const ignored: string[] = [];
  const baseFiles = () => base.value ? stored.get(base.value)! : new Map<string, Uint8Array>();
  const syncBase = () => {
    commitment.value = base.value ? decode(baseFiles().get("/ID.txt")) : commitment.value;
    const fixture = manifest.fixtures.find(item => item.id === base.value);
    const clipped = fixture?.policy.kind === "clipped-gap";
    (document.querySelector(`input[name=policy][value=${clipped ? "clipped-gap" : "exact-match"}]`) as HTMLInputElement).checked = true;
    if (fixture?.policy.kind === "clipped-gap") {
      for (const input of document.querySelectorAll<HTMLInputElement>("#policy-values input")) {
        input.value = (fixture.policy as unknown as Record<string, string>)[input.dataset.key!] ?? "";
      }
    }
    syncPolicy();
    renderRoles();
  };
  const syncPolicy = () => {
    $("policy-values").hidden = (document.querySelector("input[name=policy]:checked") as HTMLInputElement).value !== "clipped-gap";
  };
  const renderRoles = () => {
    const merged = new Map([...baseFiles(), ...uploaded]);
    const leaves = [...merged.keys()].filter(path => path.startsWith("/ivk/leaf/"));
    const shown = [...REQUIRED, ...(leaves.length ? leaves : ["/ivk/leaf/<n>.bin"])];
    $("roles").replaceChildren(...shown.map(path => {
      const source = uploaded.has(path) ? "user" : merged.has(path) ? "base" : "";
      const row = element("div", { className: "role" }, element("span", { className: `dot ${source}` }),
        element("code", { textContent: path.slice(1) }),
        element("span", { textContent: source === "user" ? `yours, ${mib(uploaded.get(path)!.length)}` : source === "base" ? "stored" : "missing" }));
      if (!source) row.classList.add("missing");
      return row;
    }));
    const hint = $("ignored");
    hint.hidden = ignored.length === 0;
    hint.textContent = ignored.length ? `Ignored: ${ignored.slice(0, 6).join(", ")}${ignored.length > 6 ? "…" : ""}` : "";
  };
  const roleOf = (file: File): string | undefined => {
    const relative = (file.webkitRelativePath || file.name).split("/").slice(file.webkitRelativePath ? 1 : 0).join("/");
    const name = file.name;
    if (/^config\/(policy\.txt|KL\.bin|layout\.txt)$/.test(relative) || /^(policy\.txt|KL\.bin|layout\.txt)$/.test(name)) return `/config/${name}`;
    if (name === "key.bin") return "/ivk/key.bin";
    if (/^\d+\.bin$/.test(name)) return `/ivk/leaf/${name}`;
    if (name.endsWith(".proof")) return "/example.proof";
    if (name.endsWith(".req")) return "/example.req";
    if (name.endsWith(".y")) return "/example.y";
    if (name === "ID.txt") return "/ID.txt";
  };
  const addFiles = async (list: FileList | File[]) => {
    for (const file of Array.from(list)) {
      const role = roleOf(file);
      if (!role) { ignored.push(file.name); continue; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (role === "/ID.txt") commitment.value = decode(bytes);
      else uploaded.set(role, bytes);
    }
    renderRoles();
    status.textContent = `${uploaded.size} file${uploaded.size === 1 ? "" : "s"} of yours loaded.`;
  };
  base.addEventListener("change", syncBase);
  for (const input of document.querySelectorAll<HTMLInputElement>("input[name=policy]")) input.addEventListener("change", syncPolicy);
  for (const id of ["pick-files", "pick-folder"]) {
    $<HTMLInputElement>(id).addEventListener("change", event => {
      const input = event.target as HTMLInputElement;
      if (input.files) void addFiles(input.files);
      input.value = "";
    });
  }
  $("clear-files").addEventListener("click", () => { uploaded.clear(); ignored.length = 0; renderRoles(); status.textContent = "Cleared your files."; });
  const drop = $("drop");
  drop.addEventListener("dragover", event => { event.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", event => {
    event.preventDefault();
    drop.classList.remove("over");
    if (event.dataTransfer?.files) void addFiles(event.dataTransfer.files);
  });
  syncBase();

  button.disabled = false;
  progress.style.width = "100%";
  status.textContent = "Ready. Everything is loaded; the network is no longer needed.";

  const currentCase = (): Case | string => {
    const custom = (document.querySelector("input[name=fixture]:checked") as HTMLInputElement).value === "custom";
    if (!custom) {
      const choice = (document.querySelector("input[name=fixture]:checked") as HTMLInputElement).value;
      const fixture = choice === TAMPERED ? exact : manifest.fixtures.find(item => item.id === choice)!;
      const files = choice === TAMPERED ? tampered(stored.get(exact.id)!) : stored.get(fixture.id)!;
      return { label: choice === TAMPERED ? "Tampered proof" : fixture.title, files, id: decode(files.get("/ID.txt")),
        policy: fixture.policy, provenance: `examples/${fixture.id} at FlashProve ${manifest.upstreamCommit.slice(0, 12)}${choice === TAMPERED ? ", one proof byte flipped" : ""}` };
    }
    const files = new Map([...baseFiles(), ...uploaded]);
    const missing = REQUIRED.filter(path => !files.has(path));
    if (missing.length) return `Missing ${missing.map(path => path.slice(1)).join(", ")}.`;
    if (![...files.keys()].some(path => path.startsWith("/ivk/leaf/"))) return "Missing a leaf file (ivk/leaf/<n>.bin).";
    const id = commitment.value.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(id)) return "Enter the commitment ID as 64 hexadecimal digits.";
    const clipped = (document.querySelector("input[name=policy]:checked") as HTMLInputElement).value === "clipped-gap";
    let policy: AcceptanceExpectations["policy"] = { kind: "exact-match" };
    if (clipped) {
      const values = Object.fromEntries([...document.querySelectorAll<HTMLInputElement>("#policy-values input")].map(input => [input.dataset.key!, input.value.trim()]));
      if (!["C", "theta", "cap", "s"].every(key => /^(0|[1-9][0-9]{0,19})$/.test(values[key] ?? "")) || values.sh !== "8") {
        return "Clipped gap needs whole numbers for C, theta, cap and s, and sh = 8.";
      }
      policy = { kind: "clipped-gap", C: values.C, theta: values.theta, cap: values.cap, s: values.s, sh: "8" };
    }
    return { label: "Your proof", files, id, policy,
      provenance: `${uploaded.size} uploaded file${uploaded.size === 1 ? "" : "s"}${base.value ? ` over examples/${base.value}` : ""}` };
  };

  $<HTMLFormElement>("form").addEventListener("submit", async event => {
    event.preventDefault();
    const run = currentCase();
    if (typeof run === "string") { status.textContent = run; return; }
    const args = ["config", "ivk", "example.req", "example.y", "example.proof", "-id", run.id, "-q"];
    if (run.policy.kind === "clipped-gap") {
      const p = run.policy;
      args.push("-policy", `clipped-gap,${p.C},${p.theta},${p.cap},${p.s},${p.sh}`);
    }
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    $("verify-label").textContent = "Verifying…";
    results.setAttribute("aria-busy", "true");
    status.textContent = `Verifying ${run.label} in a worker…`;
    const started = performance.now();
    const tick = setInterval(() => { status.textContent = `Verifying ${run.label} in a worker… ${((performance.now() - started) / 1000).toFixed(1)} s`; }, 200);
    const result = await verifier.verify(run.files, args);
    clearInterval(tick);
    const elapsed = performance.now() - started;
    render(manifest, run, result, elapsed);
    results.hidden = false;
    results.setAttribute("aria-busy", "false");
    button.disabled = false;
    button.setAttribute("aria-busy", "false");
    $("verify-label").textContent = (document.querySelector("input[name=fixture]:checked") as HTMLInputElement).value === "custom" ? "Verify your proof" : "Verify this proof";
    const accepted = $("acceptance").className === "accepted";
    status.textContent = `${run.label}: verdict ${result.verdict ?? "none"}, ${accepted ? "accepted" : "not accepted"}.`;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) results.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

void main();
