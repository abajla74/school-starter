// Pipeline: every candidate as a card in a column for their stage.
// Filter by role, search by name, click a card to see details and change the stage.
App.register({
  id: "pipeline",
  title: "Pipeline",
  icon: "🗂️",
  async render(root, data) {
    const { h } = App;
    let candidates = await App.api.listCandidates();
    let selectedId = null;

    const roleSelect = h("select", { onchange: () => drawBoard() },
      h("option", { value: "" }, "All roles"),
      data.openings.map((o) => h("option", { value: o.id }, o.title)));
    const search = h("input", { type: "search", placeholder: "Type a name…", oninput: () => drawBoard() });

    const boardBox = h("div", {});
    const details = h("div", {});

    const roleTitle = (c) => (App.opening(c.openingId) || {}).title || "Unknown role";

    function visible() {
      const role = roleSelect.value;
      const q = search.value.trim().toLowerCase();
      return candidates.filter((c) =>
        (!role || c.openingId === role) && (!q || (c.name || "").toLowerCase().includes(q)));
    }

    function drawBoard() {
      const list = visible();
      boardBox.replaceChildren(
        h("div", { class: "board" },
          App.STAGES.map((stage) => {
            const inStage = list.filter((c) => c.stage === stage);
            return h("div", { class: "column" },
              h("div", { class: "column-head" }, App.stageBadge(stage), h("span", { class: "muted" }, `(${inStage.length})`)),
              inStage.map((c) =>
                h("div", { class: "cand" + (c.id === selectedId ? " selected" : ""), onclick: () => select(c.id) },
                  h("strong", {}, c.name),
                  h("div", { class: "muted" }, roleTitle(c)),
                  h("div", { class: "muted" }, `${c.experienceYears || 0} yrs · ${App.date(c.appliedOn)}`))));
          })),
      );
      if (!list.length) boardBox.append(h("p", { class: "empty" }, "No candidates match your filter."));
    }

    function select(id) {
      selectedId = id;
      drawBoard();
      drawDetails();
      details.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function drawDetails(message) {
      const c = candidates.find((x) => x.id === selectedId);
      if (!c) { details.replaceChildren(); return; }

      const [cvUrl, recUrl] = await Promise.all([
        App.api.fileUrl(c.cv).catch(() => null),
        App.api.fileUrl(c.recording).catch(() => null),
      ]);

      const stageSelect = h("select", {}, App.STAGES.map((s) => h("option", { value: s, selected: s === c.stage }, s)));
      const status = h("div", { style: { marginTop: "10px" } }, message);
      const saveBtn = h("button", { class: "primary", onclick: async () => {
        saveBtn.disabled = true;
        status.replaceChildren(App.notice("Saving…"));
        try {
          const updated = await App.api.updateCandidate(c.id, { stage: stageSelect.value });
          candidates = candidates.map((x) => (x.id === c.id ? { ...x, ...updated, stage: stageSelect.value } : x));
          drawBoard();
          drawDetails(App.notice(`Saved: ${c.name} is now in "${stageSelect.value}".`, "green"));
        } catch (err) {
          status.replaceChildren(App.notice(err.message, "red"));
          saveBtn.disabled = false;
        }
      } }, "Save");

      const said = c.transcript ? ["Transcript of intro recording", c.transcript]
        : c.aboutMe ? ["About me", c.aboutMe] : ["About me", "Nothing written."];

      details.replaceChildren(
        h("div", { class: "card" },
          h("h2", {}, c.name, " ", App.stageBadge(c.stage)),
          h("dl", { class: "kv" },
            h("dt", {}, "Role"), h("dd", {}, roleTitle(c)),
            h("dt", {}, "Phone"), h("dd", {}, c.phone || "—"),
            h("dt", {}, "Email"), h("dd", {}, c.email || "—"),
            h("dt", {}, "Qualification"), h("dd", {}, c.qualification || "—"),
            h("dt", {}, "B.Ed"), h("dd", {}, c.bEd ? "Yes" : "No"),
            h("dt", {}, "Current school"), h("dd", {}, c.currentSchool || "—"),
            h("dt", {}, "Experience"), h("dd", {}, `${c.experienceYears || 0} years`),
            h("dt", {}, "Applied on"), h("dd", {}, `${App.date(c.appliedOn)}${c.source ? " · via " + c.source : ""}`),
            h("dt", {}, "CV"), h("dd", {}, cvUrl ? h("a", { href: cvUrl, target: "_blank", rel: "noopener" }, "Open CV (PDF)") : h("span", { class: "muted" }, "No CV uploaded")),
            h("dt", {}, "Intro recording"), h("dd", {}, recUrl
              ? h("audio", { controls: true, src: recUrl, style: { width: "100%", maxWidth: "360px" } })
              : h("span", { class: "muted" }, "No recording"))
          ),
          h("h3", { style: { marginTop: "16px" } }, said[0]),
          h("pre", { class: "ai" }, said[1]),
          h("div", { class: "row", style: { marginTop: "16px", alignItems: "flex-end" } },
            h("div", { class: "field" }, h("label", {}, "Change stage"), stageSelect),
            h("div", { class: "field", style: { flex: "0 0 auto" } }, saveBtn)),
          h("p", { class: "muted" }, "Only a person changes a candidate's stage. Nothing moves automatically."),
          status
        )
      );
    }

    root.append(
      App.header("Pipeline", "Every candidate, by stage. Click a card to see details and move them along."),
      h("div", { class: "card" },
        h("div", { class: "row" },
          h("div", { class: "field" }, h("label", {}, "Role"), roleSelect),
          h("div", { class: "field" }, h("label", {}, "Search by name"), search))),
      boardBox,
      details
    );
    drawBoard();
    if (!candidates.length) boardBox.prepend(App.notice("No candidates yet. Share the application form to get some!"));
  },
});
