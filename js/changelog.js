// Changelog type filter: pills above the list show only the chosen entry types
// (pick one or more; "All" clears the choice). The choice is kept in the URL as
// ?type=update,pending so a filtered view can be shared. Month headings and the
// "Open questions" heading hide when none of their entries are showing.
(function () {
    const bar = document.querySelector('.log-filter');
    if (!bar) return;
    const pills = [...bar.querySelectorAll('.fchip')];
    const entries = [...document.querySelectorAll('.log-entry')];
    const none = document.querySelector('.log-none');
    const known = new Set(pills.map((p) => p.dataset.type).filter(Boolean));
    let chosen = new Set((new URLSearchParams(location.search).get('type') || '').split(',').filter((t) => known.has(t)));

    const apply = () => {
        pills.forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.type ? chosen.has(p.dataset.type) : chosen.size === 0)));
        entries.forEach((e) => { e.hidden = chosen.size > 0 && !chosen.has(e.dataset.type); });
        // Each h2 heads the entries up to the next h2; hide it (and its intro line) if they're all hidden.
        document.querySelectorAll('.prose h2').forEach((h) => {
            const group = [];
            let n = h.nextElementSibling;
            while (n && n.tagName !== 'H2') { group.push(n); n = n.nextElementSibling; }
            const rows = group.filter((g) => g.classList.contains('log-entry'));
            const empty = rows.length ? rows.every((r) => r.hidden) : chosen.size > 0;
            h.hidden = empty;
            group.filter((g) => g.classList.contains('log-section-intro')).forEach((g) => { g.hidden = empty; });
            const link = h.id && document.querySelector('.toc a[href="#' + h.id + '"]');
            if (link) link.parentElement.hidden = empty;
        });
        if (none) none.hidden = entries.some((e) => !e.hidden);
        const params = new URLSearchParams(location.search);
        params.delete('type');
        const rest = params.toString();
        const query = [rest, chosen.size ? 'type=' + [...chosen].join(',') : ''].filter(Boolean).join('&');
        history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
        document.dispatchEvent(new CustomEvent('log-filter'));
    };

    bar.addEventListener('click', (ev) => {
        const p = ev.target.closest('.fchip');
        if (!p) return;
        const t = p.dataset.type;
        if (!t) chosen.clear();
        else if (chosen.has(t)) chosen.delete(t);
        else chosen.add(t);
        if (chosen.size === known.size) chosen.clear();
        apply();
    });
    apply();
})();
