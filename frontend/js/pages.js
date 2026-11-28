/**
 * Shared page interactions: swipe cards, sign-in feedback and HTML escaping.
 */
(function () {
    'use strict';

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    function escapeHtml(value) {
        const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return String(value ?? '').replace(/[&<>"']/g, c => map[c]);
    }

    function make(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    // ─── Swipe cards ──────────────────────────────────────────────
    /** cards: [{ icon, title, meta, lines: [] }] */
    function deck(container, cards) {
        container.replaceChildren();
        if (!cards.length) {
            container.appendChild(make('p', 'page-hint', 'No recommendations available.'));
            return;
        }
        const track = make('div', 'deck-track');
        track.tabIndex = 0;
        track.setAttribute('role', 'group');
        track.setAttribute('aria-label', 'Recommendations. Scroll sideways to see more.');
        cards.forEach((card, i) => {
            const el = make('article', 'deck-card');
            el.style.setProperty('--i', i);
            el.append(make('div', 'deck-icon', card.icon), make('h3', '', card.title));
            if (card.meta) el.appendChild(make('div', 'deck-meta', card.meta));
            if (card.lines && card.lines.length) {
                const list = make('ul');
                card.lines.forEach(line => list.appendChild(make('li', '', line)));
                el.appendChild(list);
            }
            track.appendChild(el);
        });

        const nav = make('div', 'deck-nav');
        const prev = make('button', '', '‹');
        const next = make('button', '', '›');
        const count = make('span', 'deck-count');
        prev.type = next.type = 'button';
        prev.setAttribute('aria-label', 'Previous card');
        next.setAttribute('aria-label', 'Next card');
        nav.append(prev, count, next);
        container.append(track, nav);

        const step = () => track.firstElementChild.offsetWidth + 16;
        function update() {
            const end = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
            const index = end ? cards.length - 1 : Math.round(track.scrollLeft / step());
            count.textContent = `${Math.min(index, cards.length - 1) + 1} of ${cards.length}`;
            prev.disabled = track.scrollLeft <= 2;
            next.disabled = end;
            nav.hidden = track.scrollWidth <= track.clientWidth + 2;
        }
        const move = direction => track.scrollBy({ left: direction * step(), behavior: reduced.matches ? 'auto' : 'smooth' });
        prev.addEventListener('click', () => move(-1));
        next.addEventListener('click', () => move(1));
        track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
        new ResizeObserver(update).observe(track);

        // Mouse dragging; touch screens already swipe natively
        let from = null;
        track.addEventListener('pointerdown', e => {
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            from = { x: e.clientX, left: track.scrollLeft };
            track.setPointerCapture(e.pointerId);
            track.classList.add('is-dragging');
        });
        track.addEventListener('pointermove', e => {
            if (from) track.scrollLeft = from.left - (e.clientX - from.x);
        });
        const drop = () => { from = null; track.classList.remove('is-dragging'); };
        track.addEventListener('pointerup', drop);
        track.addEventListener('pointercancel', drop);
        update();
    }

    // ─── Sign in and sign up ──────────────────────────────────────
    function message(field) {
        const value = field.value;
        if (field.id === 'confirmPassword' && value && value !== document.getElementById('password').value) {
            return 'Passwords do not match';
        }
        if (field.required && !value) return 'This field is required';
        if (field.type === 'email' && field.validity.typeMismatch) return 'Enter a valid email address';
        const isSignup = Boolean(document.getElementById('signupForm'));
        if (isSignup && field.id === 'password' && value.length < 6) return 'Use at least 6 characters';
        return '';
    }

    function check(field) {
        const group = field.closest('.form-group');
        if (!group) return;
        const text = message(field);
        let note = group.querySelector('.field-error');
        if (text) {
            if (!note) {
                note = make('div', 'field-error');
                note.id = `${field.id}-error`;
                note.setAttribute('role', 'alert');
                group.appendChild(note);
            }
            if (note.textContent !== text) note.textContent = text;
            field.setAttribute('aria-invalid', 'true');
            field.setAttribute('aria-describedby', note.id);
        } else {
            if (note) note.remove();
            field.removeAttribute('aria-invalid');
            field.removeAttribute('aria-describedby');
        }
        group.classList.toggle('is-valid', !text && Boolean(field.value));
    }

    function validation(form) {
        const fields = [...form.querySelectorAll('input, select')];
        fields.forEach(field => {
            field.addEventListener('blur', () => { if (field.value) check(field); });
            field.addEventListener('input', () => {
                if (field.hasAttribute('aria-invalid') || field.id === 'confirmPassword') check(field);
                const confirm = document.getElementById('confirmPassword');
                if (field.id === 'password' && confirm && confirm.value) check(confirm);
            });
            // Replace the browser's pop-up bubble with the message under the field
            field.addEventListener('invalid', e => {
                e.preventDefault();
                check(field);
                const first = fields.find(f => !f.validity.valid);
                if (first === field) field.focus();
            });
        });
    }

    function shake() {
        const card = document.querySelector('.auth-card');
        if (!card) return;
        card.classList.remove('fx-shake-card');
        void card.offsetWidth;
        card.classList.add('fx-shake-card');
    }

    function success(text) {
        const screen = make('div', 'success-screen');
        screen.setAttribute('role', 'status');
        screen.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle pathLength="1" cx="50" cy="50" r="44"/><path pathLength="1" d="M30 52l14 14 27-30"/></svg>';
        screen.appendChild(make('div', '', text));
        document.body.appendChild(screen);
    }

    // Remove the overlay if the visitor comes back with the Back button
    window.addEventListener('pageshow', e => {
        if (e.persisted) document.querySelectorAll('.success-screen').forEach(el => el.remove());
    });

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('#loginForm, #signupForm').forEach(validation);
    });

    window.healthPages = { escapeHtml, deck, shake, success };
})();
