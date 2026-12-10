(() => {
    'use strict';

    const page = document.querySelector('.cw-copy');
    const get = (id) => document.getElementById(id);
    const kind = get('cw-kind');
    const characterSpeed = get('cw-character-speed');
    const effectiveSpeed = get('cw-effective-speed');
    const playButton = get('cw-play');
    const progress = get('cw-progress');
    const audioStatus = get('cw-audio-status');
    const entry = get('cw-entry');
    const check = get('cw-check');
    const next = get('cw-next');
    const result = page.querySelector('.cw-result');
    const alignment = page.querySelector('.cw-alignment');
    const listenHelp = page.querySelector('.cw-listen-help');
    const speedUp = get('cw-speed-up');
    const announcement = get('cw-score-announcement');
    const codeButtons = [...page.querySelectorAll('.cw-code')];
    const codes = new Map(codeButtons.map((button) => [button.dataset.char, button.dataset.code]));
    const charsets = Object.fromEntries([...page.querySelectorAll('[data-charset]')].map((grid) => [
        grid.dataset.charset, [...grid.children].map((button) => button.dataset.char)
    ]));
    charsets.mixed = [...charsets.letters, ...charsets.digits];

    let prompt = '';
    let heard = false;
    let graded = false;
    let streak = 0;
    let audioContext;
    let playback;
    let playRequest = 0;
    let progressFrame;

    function updateControls() {
        const playingPrompt = playback?.type === 'prompt';
        playButton.querySelector('span').textContent = playingPrompt ? '停止播放' : heard ? '重听码组' : '播放码组';
        playButton.querySelector('i').className = playingPrompt ? 'fas fa-stop' : 'fas fa-play';
        entry.disabled = !prompt || graded;
        check.disabled = !heard || graded;
        check.hidden = graded;
        next.hidden = !graded;
    }

    function stopAudio() {
        playRequest++;
        cancelAnimationFrame(progressFrame);
        if (!playback) return;

        const { oscillator, gain, trigger } = playback;
        playback = undefined;
        const now = audioContext.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, .004);
        oscillator.stop(now + .02);
        trigger?.classList.remove('is-playing');
        progress.value = heard ? 1 : 0;
        audioStatus.textContent = '';
        updateControls();
    }

    async function play(text, type, trigger) {
        stopAudio();
        const request = playRequest;

        try {
            audioContext ??= new AudioContext();
            await audioContext.resume();
        } catch {
            if (request === playRequest) audioStatus.textContent = '音频未能播放，请再点一次。';
            return;
        }
        if (request !== playRequest) return;

        const unit = 1.2 / Number(characterSpeed.value);
        // PARIS contains 31 signal units and 19 units of Farnsworth spacing.
        const spacingUnit = (60 / Number(effectiveSpeed.value) - 31 * unit) / 19;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.frequency.value = 650;
        oscillator.connect(gain).connect(audioContext.destination);
        gain.gain.value = 0;

        const start = audioContext.currentTime + .08;
        let cursor = start;
        [...text].forEach((char, index) => {
            if (index > 0) cursor += 3 * spacingUnit;
            [...codes.get(char)].forEach((mark, position) => {
                if (position > 0) cursor += unit;
                const end = cursor + (mark === '.' ? unit : 3 * unit);
                gain.gain.setValueAtTime(0, cursor);
                gain.gain.linearRampToValueAtTime(.2, cursor + .004);
                gain.gain.setValueAtTime(.2, end - .004);
                gain.gain.linearRampToValueAtTime(0, end);
                cursor = end;
            });
        });

        const session = { oscillator, gain, type, trigger };
        playback = session;
        trigger?.classList.add('is-playing');
        audioStatus.textContent = type === 'prompt' ? '正在播放码组' : `正在试听 ${text}`;
        updateControls();

        if (type === 'prompt') {
            progress.value = 0;
            const trackProgress = () => {
                progress.value = Math.max(0, Math.min(1, (audioContext.currentTime - start) / (cursor - start)));
                progressFrame = requestAnimationFrame(trackProgress);
            };
            trackProgress();
        }

        oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
            if (playback !== session) return;

            playback = undefined;
            trigger?.classList.remove('is-playing');
            cancelAnimationFrame(progressFrame);
            if (type === 'prompt') {
                heard = true;
                progress.value = 1;
            }
            audioStatus.textContent = '';
            updateControls();
        };
        oscillator.start(start);
        oscillator.stop(cursor + .01);
    }

    function drawPrompt() {
        const pool = charsets[kind.value];
        const drawn = Array.from({ length: 5 }, () => pool[Math.floor(Math.random() * pool.length)]).join('');
        if (drawn !== prompt) return drawn;
        const replacement = pool[(pool.indexOf(drawn.at(-1)) + 1) % pool.length];
        return drawn.slice(0, -1) + replacement;
    }

    function resetRound(newPrompt = '') {
        stopAudio();
        prompt = newPrompt;
        heard = false;
        graded = false;
        progress.value = 0;
        entry.value = '';
        audioStatus.textContent = '';
        announcement.textContent = '';
        result.hidden = true;
        updateControls();
    }

    function playPrompt() {
        if (playback?.type === 'prompt') {
            stopAudio();
            return;
        }
        prompt ||= drawPrompt();
        updateControls();
        if (!graded) entry.focus({ preventScroll: true });
        play(prompt, 'prompt');
    }

    function align(expected, actual) {
        const distance = Array.from({ length: expected.length + 1 }, (_, row) => [row]);
        for (let col = 1; col <= actual.length; col++) distance[0][col] = col;
        for (let row = 1; row <= expected.length; row++) {
            for (let col = 1; col <= actual.length; col++) {
                distance[row][col] = Math.min(
                    distance[row - 1][col] + 1,
                    distance[row][col - 1] + 1,
                    distance[row - 1][col - 1] + Number(expected[row - 1] !== actual[col - 1])
                );
            }
        }

        const pairs = [];
        let row = expected.length;
        let col = actual.length;
        while (row || col) {
            const original = expected[row - 1];
            const typed = actual[col - 1];
            if (row && col && distance[row][col] === distance[row - 1][col - 1] + Number(original !== typed)) {
                pairs.push({ original, typed, status: original === typed ? 'correct' : 'wrong' });
                row--;
                col--;
            } else if (row && distance[row][col] === distance[row - 1][col] + 1) {
                pairs.push({ original, status: 'missed' });
                row--;
            } else {
                pairs.push({ typed, status: 'extra' });
                col--;
            }
        }
        return pairs.reverse();
    }

    function showAlignment(pairs) {
        alignment.replaceChildren();
        alignment.style.setProperty('--cw-columns', pairs.length);
        for (const [side, title] of [['original', '原文'], ['typed', '听抄']]) {
            const row = document.createElement('div');
            row.className = 'cw-alignment-row';
            const label = document.createElement('span');
            label.textContent = title;
            row.append(label);
            for (const pair of pairs) {
                const canListen = side === 'original' && pair.original && pair.status !== 'correct';
                const cell = document.createElement(canListen ? 'button' : 'span');
                cell.className = 'cw-cell';
                cell.dataset.status = pair.status;
                cell.textContent = pair[side] ?? '—';
                if (canListen) {
                    cell.type = 'button';
                    cell.dataset.char = pair.original;
                    cell.setAttribute('aria-label', `试听 ${pair.original}`);
                }
                row.append(cell);
            }
            alignment.append(row);
        }
    }

    function grade(event) {
        event.preventDefault();
        if (!heard || graded) return;

        stopAudio();
        const typed = [...entry.value.replace(/\s/g, '').toUpperCase()];
        const pairs = align(prompt, typed);
        const counts = { correct: 0, missed: 0, wrong: 0, extra: 0 };
        pairs.forEach(({ status }) => counts[status]++);
        graded = true;
        streak = typed.join('') === prompt ? streak + 1 : 0;

        const score = `${counts.correct} / ${prompt.length} 个字符正确`;
        const errors = [[counts.missed, '漏抄'], [counts.wrong, '错抄'], [counts.extra, '多抄']]
            .filter(([count]) => count)
            .map(([count, label]) => `${label} ${count}`);
        const detail = errors.join(' · ') || (streak > 1 ? `连续 ${streak} 组全对` : '整组正确');
        get('cw-score').textContent = score;
        get('cw-result-detail').textContent = detail;
        showAlignment(pairs);
        listenHelp.hidden = !(counts.missed || counts.wrong);

        const faster = Number(effectiveSpeed.value) + 2;
        speedUp.hidden = streak < 3 || faster > Number(characterSpeed.value);
        speedUp.textContent = `提速到 ${faster} WPM`;
        speedUp.value = faster;
        result.hidden = false;
        announcement.textContent = `${score}。${detail}。`;
        updateControls();
        next.focus({ preventScroll: true });
    }

    function changeSettings() {
        const cap = Number(characterSpeed.value);
        if (Number(effectiveSpeed.value) > cap) effectiveSpeed.value = cap;
        for (const option of effectiveSpeed.options) option.disabled = Number(option.value) > cap;
        streak = 0;
        resetRound();
    }

    playButton.addEventListener('click', playPrompt);
    entry.form.addEventListener('submit', grade);
    next.addEventListener('click', () => {
        resetRound(drawPrompt());
        playPrompt();
    });
    speedUp.addEventListener('click', () => {
        effectiveSpeed.value = speedUp.value;
        changeSettings();
        playPrompt();
    });
    for (const setting of [kind, characterSpeed, effectiveSpeed]) setting.addEventListener('change', changeSettings);
    page.addEventListener('click', (event) => {
        const trigger = event.target.closest('button[data-char]');
        if (trigger) play(trigger.dataset.char, 'reference', trigger);
    });

    changeSettings();
    playButton.disabled = false;
    codeButtons.forEach((button) => { button.disabled = false; });
})();
