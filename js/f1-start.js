(() => {
    'use strict';

    const game = document.querySelector('.f1-start-game');
    const pad = game.querySelector('.f1-start-pad');
    const lightColumns = [...pad.querySelectorAll('.f1-start-light-column')];
    const action = pad.querySelector('.f1-start-action');
    const playerTime = game.querySelector('.f1-start-score-player .f1-start-time');
    const status = game.querySelector('.f1-start-status');
    const benchmark = Number(document.getElementById('f1-start-benchmark').textContent);

    let columnsOn = 0;
    let lightsOutAt = null;
    let timer;
    let frame;

    function setState(state, label) {
        game.dataset.state = state;
        action.textContent = label;
    }

    function showLights(count) {
        columnsOn = count;
        lightColumns.forEach((column, index) => column.classList.toggle('is-lit', index < count));
    }

    function advanceLights() {
        showLights(columnsOn + 1);
        if (columnsOn < lightColumns.length) {
            timer = setTimeout(advanceLights, 1000);
            return;
        }

        timer = setTimeout(() => {
            // Switch off the lights on the browser's next rendering frame.
            frame = requestAnimationFrame(() => {
                showLights(0);
                setState('go', '起步');
                lightsOutAt = performance.now();
            });
        }, 400 + Math.random() * 2400);
    }

    function finishRound(state, message) {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        showLights(0);
        setState(state, '再试一次');
        status.textContent = message;
    }

    function activate(inputAt = performance.now()) {
        const state = game.dataset.state;
        if (state === 'waiting' || (state === 'go' && inputAt < lightsOutAt)) {
            finishRound('jump', '抢跑！等五列红灯全部熄灭再起步。');
            return;
        }

        if (state === 'go') {
            const time = Math.round(inputAt - lightsOutAt);
            const difference = time - benchmark;
            playerTime.textContent = time;

            let comparison = '和维斯塔潘打平！';
            if (difference < 0) comparison = `比维斯塔潘快 ${-difference} ms`;
            if (difference > 0) comparison = `比维斯塔潘慢 ${difference} ms`;
            finishRound(difference <= 0 ? 'matched' : 'finished', comparison);
            return;
        }

        playerTime.textContent = '—';
        status.textContent = '';
        lightsOutAt = null;
        setState('waiting', '起步');
        timer = setTimeout(advanceLights, 750);
    }

    pad.addEventListener('pointerdown', (event) => {
        if (event.isPrimary && event.button === 0) activate(event.timeStamp);
    });

    // Keyboard activation and assistive technology can emit clicks without a pointer.
    pad.addEventListener('click', (event) => {
        if (event.detail === 0) activate(event.timeStamp);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key !== ' ' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.target !== pad && event.target.closest('a, button, input, textarea, select, summary, [contenteditable]')) return;

        event.preventDefault();
        if (!event.repeat) activate(event.timeStamp);
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && ['waiting', 'go'].includes(game.dataset.state)) {
            finishRound('interrupted', '页面切到后台，本轮已结束。');
        }
    });

    pad.disabled = false;
})();
