(() => {
  const editors = {
    items: { title: "items editor", src: "item-editor.html" },
    badges: { title: "badge editor", src: "badge-editor.html" },
    events: { title: "event editor", src: "event-editor.html" },
    quests: { title: "quest and arena editor", src: "quest-editor.html" },
    effects: { title: "effect editor", src: "effect-editor.html" },
    mobs: { title: "open world mob editor", src: "mob-editor.html" },
    music: { title: "music editor", src: "music-editor.html" },
    saves: { title: "save editor", src: "save-editor.html" },
    changelog: { title: "changelog editor", src: "changelog-editor.html" },
    site: { title: "site controls editor", src: "site-control-editor.html" },
    wiki: { title: "wiki editor", src: "wiki.html" }
  };
  const storageKey = "inventoryEditorHubTabV1";
  const tabs = Array.from(document.querySelectorAll(".editor-tab"));
  const frame = document.getElementById("editorFrame");
  const panel = document.getElementById("editorPanel");
  const loading = document.getElementById("frameLoading");
  let active = "";

  function select(key, remember = true) {
    const editor = editors[key];
    if (!editor) return;
    active = key;
    tabs.forEach(tab => {
      const selected = tab.dataset.editor === key;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", `tab-${key}`);
    frame.title = editor.title;
    loading.classList.remove("done");
    if (frame.dataset.editor !== key) {
      frame.dataset.editor = key;
      frame.src = editor.src;
    } else if (frame.contentDocument?.readyState === "complete") {
      loading.classList.add("done");
    }
    if (remember) localStorage.setItem(storageKey, key);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab.dataset.editor));
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      tabs[next].focus();
      select(tabs[next].dataset.editor);
    });
  });
  frame.addEventListener("load", () => {
    if (frame.dataset.editor === active) loading.classList.add("done");
  });
  let initial = "items";
  try { if (editors[localStorage.getItem(storageKey)]) initial = localStorage.getItem(storageKey); } catch {}
  select(initial, false);
})();
