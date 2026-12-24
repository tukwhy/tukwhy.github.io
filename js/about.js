(() => {
    const atlas = document.querySelector('[data-about-atlas]');
    const grid = atlas?.querySelector('.about-city-photos');
    if (!grid) return;

    const cityButtons = atlas.querySelectorAll('[data-city]');
    const gallery = atlas.querySelector('.about-city-gallery');
    const photos = Array.from(grid.querySelectorAll('.about-city-photo'));
    const count = atlas.querySelector('.about-photo-count');
    const status = atlas.querySelector('.about-gallery-status');
    const pager = atlas.querySelector('.about-album-pager');
    const [back, forward] = pager.querySelectorAll('button');
    const compact = matchMedia('(max-width: 799px)');
    const getPageSize = () => compact.matches ? 6 : 12;
    let pageSize = getPageSize();
    let album = photos;
    let page = 0;

    function arrangePhotos(links) {
        // At equal height, row width is proportional to the sum of aspect ratios.
        // Find the least uneven set of line breaks, including the last row.
        const target = compact.matches ? 2.6 : 5.2;
        const maxPerRow = compact.matches ? 3 : 6;
        const layouts = [{ cost: 0, rows: [] }];
        for (let end = 1; end <= links.length; end++) {
            let sum = 0;
            for (let start = end - 1; start >= Math.max(0, end - maxPerRow); start--) {
                sum += Number(links[start].style.getPropertyValue('--ratio'));
                const cost = layouts[start].cost + (sum - target) ** 2;
                if (!layouts[end] || cost < layouts[end].cost) {
                    layouts[end] = { cost, rows: [...layouts[start].rows, links.slice(start, end)] };
                }
            }
        }

        grid.classList.toggle('is-small', links.length <= 2);
        grid.replaceChildren(...layouts[links.length].rows.map(photos => {
            const row = document.createElement('div');
            row.className = 'about-photo-row';
            row.append(...photos);
            return row;
        }));
    }

    function showPage(index) {
        const pages = Math.ceil(album.length / pageSize);
        page = Math.max(0, Math.min(index, pages - 1));
        const start = page * pageSize;
        arrangePhotos(album.slice(start, start + pageSize));
        count.textContent = `${album.length} 张`;
        pager.hidden = pages <= 1;
        pager.querySelector('span').textContent = `${page + 1} / ${pages}`;
        back.disabled = page === 0;
        forward.disabled = page === pages - 1;
        const city = atlas.querySelector('[data-city][aria-pressed="true"]')?.dataset.city;
        status.textContent = `${city || '全部'}，${album.length} 张，第 ${page + 1} 页，共 ${pages} 页`;
    }

    function goToPage(index) {
        showPage(index);
        // The toolbar can be pinned while the first row is above the viewport.
        if (gallery.getBoundingClientRect().top < 64) gallery.scrollIntoView({ block: 'start' });
    }

    for (const button of cityButtons) {
        button.addEventListener('click', () => {
            const city = button.dataset.city;
            for (const option of cityButtons) {
                option.setAttribute('aria-pressed', String(option.dataset.city === city));
            }
            album = city ? photos.filter(link => link.dataset.photoCity === city) : photos;
            goToPage(0);
        });
    }

    back.addEventListener('click', () => goToPage(page - 1));
    forward.addEventListener('click', () => goToPage(page + 1));
    compact.addEventListener('change', () => {
        const start = page * pageSize;
        pageSize = getPageSize();
        showPage(Math.floor(start / pageSize));
    });
    showPage(0);

    const dialog = atlas.querySelector('.about-photo-dialog');
    const zoomedPhoto = dialog.querySelector('img');
    const navigation = dialog.querySelector('.about-photo-navigation');
    const [previous, next] = navigation.querySelectorAll('button');
    let current = 0;

    function showPhoto(index) {
        current = (index + album.length) % album.length;
        const link = album[current];
        zoomedPhoto.src = link.href;
        zoomedPhoto.alt = link.querySelector('img').alt;
        navigation.hidden = album.length === 1;
        navigation.querySelector('span').textContent = `${link.dataset.photoCity} · ${current + 1} / ${album.length}`;
    }

    grid.addEventListener('click', event => {
        const link = event.target.closest('.about-city-photo');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showPhoto(album.indexOf(link));
        dialog.showModal();
    });

    previous.addEventListener('click', () => showPhoto(current - 1));
    next.addEventListener('click', () => showPhoto(current + 1));
    dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') showPhoto(current - 1);
        if (event.key === 'ArrowRight') showPhoto(current + 1);
    });

    let touchStart;
    dialog.addEventListener('touchstart', event => {
        touchStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    dialog.addEventListener('touchend', event => {
        if (!touchStart) return;
        const dx = event.changedTouches[0].clientX - touchStart.clientX;
        const dy = event.changedTouches[0].clientY - touchStart.clientY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) showPhoto(current + (dx < 0 ? 1 : -1));
    });

    dialog.querySelector('.about-photo-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
        const currentPage = Math.floor(current / pageSize);
        if (currentPage !== page) showPage(currentPage);
        album[current].focus();
    });
})();
