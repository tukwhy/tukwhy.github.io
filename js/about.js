(() => {
    const atlas = document.querySelector('[data-about-atlas]');
    if (!atlas) return;

    const cityButtons = Array.from(atlas.querySelectorAll('[data-city]'));
    const albums = Array.from(atlas.querySelectorAll('[data-city-album]'));
    const status = atlas.querySelector('.about-gallery-status');
    const dialog = atlas.querySelector('.about-photo-dialog');
    const zoomedPhoto = dialog.querySelector('img');

    for (const button of cityButtons) {
        button.addEventListener('click', () => {
            const city = button.dataset.city;
            for (const cityButton of cityButtons) {
                cityButton.setAttribute('aria-pressed', String(cityButton.dataset.city === city));
            }
            for (const album of albums) {
                album.hidden = album.id !== city;
            }
            status.textContent = albums.find(album => album.id === city).querySelector('h2').textContent;
        });
    }

    for (const link of atlas.querySelectorAll('.about-city-photo')) {
        link.addEventListener('click', event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            zoomedPhoto.src = link.href;
            zoomedPhoto.alt = link.querySelector('img').alt;
            dialog.showModal();
        });
    }

    dialog.querySelector('.about-photo-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
})();
