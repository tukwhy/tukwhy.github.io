const articleArchive = document.getElementById('article-archive');
const archiveFilters = articleArchive.querySelector('[data-archive-filters]');
const archiveButtons = archiveFilters.querySelectorAll('[data-archive-topic]');
const archiveCount = archiveFilters.querySelector('[data-archive-count]');
const archiveYears = articleArchive.querySelectorAll('[data-archive-year]');

archiveFilters.addEventListener('click', event => {
    const selected = event.target.closest('button[data-archive-topic]');
    if (!selected) return;

    const topic = selected.dataset.archiveTopic;
    archiveButtons.forEach(button => button.setAttribute('aria-pressed', button === selected));

    let total = 0;
    archiveYears.forEach(year => {
        let matches = 0;
        year.querySelectorAll('[data-archive-entry]').forEach(entry => {
            const topics = entry.dataset.archiveEntry.split(' ');
            entry.hidden = Boolean(topic) && !topics.includes(topic);
            if (entry.hidden) return;

            entry.classList.toggle('archive-entry-right', matches % 2 === 1);
            matches++;
        });
        year.hidden = matches === 0;
        total += matches;
    });
    archiveCount.textContent = `${total} 篇`;
});

archiveFilters.hidden = false;
