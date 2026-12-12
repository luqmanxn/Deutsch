// Theme Toggle Script
        const themeToggle = document.getElementById('themeToggle');
        const savedTheme = localStorage.getItem('theme');

        if (savedTheme === 'light') {
            document.body.classList.add('light');
            themeToggle.textContent = '☾ Dunkel';
        }

        themeToggle.addEventListener('click', () => {
            document.body.classList.toggle('light');
            const isLight = document.body.classList.contains('light');
            themeToggle.textContent = isLight ? '☾ Dunkel' : '☀︎ Hell';
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
        });

        // Instructions & Structure Modals Scripts
        const instructionsModal = document.getElementById('instructionsModal');
        const structureModal = document.getElementById('structureModal');
        const openModalBtn = document.getElementById('openModalBtn');
        const openStructureModalBtn = document.getElementById('openStructureModalBtn');

        const modalGotItBtn = document.getElementById('modalGotItBtn');
        const modalCloseIcon = document.getElementById('modalCloseIcon');

        const structureModalGotItBtn = document.getElementById('structureModalGotItBtn');
        const structureModalCloseIcon = document.getElementById('structureModalCloseIcon');

        let lastOpener = null;
        let lastModal = null;

        function openModalTarget(targetModal, opener) {
            if (!targetModal) return;
            lastModal = targetModal;
            lastOpener = opener || document.activeElement;
            targetModal.classList.add('active');
            targetModal.setAttribute('aria-hidden', 'false');
            targetModal.removeAttribute('inert');
            document.body.style.overflow = 'hidden';
            const first = targetModal.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
            if (first) first.focus();
        }

        function closeModalTarget(targetModal) {
            if (!targetModal) return;
            targetModal.classList.remove('active');
            targetModal.setAttribute('aria-hidden', 'true');
            targetModal.setAttribute('inert', '');
            document.body.style.overflow = '';
            if (lastModal === targetModal && lastOpener) lastOpener.focus();
        }

        if (openModalBtn) openModalBtn.addEventListener('click', () => openModalTarget(instructionsModal, openModalBtn));
        if (openStructureModalBtn) openStructureModalBtn.addEventListener('click', () => openModalTarget(structureModal, openStructureModalBtn));

        if (modalGotItBtn) modalGotItBtn.addEventListener('click', () => closeModalTarget(instructionsModal));
        if (modalCloseIcon) modalCloseIcon.addEventListener('click', () => closeModalTarget(instructionsModal));

        if (structureModalGotItBtn) structureModalGotItBtn.addEventListener('click', () => closeModalTarget(structureModal));
        if (structureModalCloseIcon) structureModalCloseIcon.addEventListener('click', () => closeModalTarget(structureModal));

        [instructionsModal, structureModal].forEach(modal => {
            if (!modal) return;
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModalTarget(modal);
                }
            });
        });

        document.addEventListener('keydown', (e) => {
            const activeModal = [instructionsModal, structureModal].find(m => m && m.classList.contains('active'));
            if (e.key === 'Escape') {
                closeModalTarget(instructionsModal);
                closeModalTarget(structureModal);
            }
            if (e.key === 'Tab' && activeModal) {
                const items = Array.from(activeModal.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(el => el.offsetParent !== null);
                if (!items.length) return;
                const firstEl = items[0], lastEl = items[items.length - 1];
                if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
                else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
            }
        });

        // Scroll parallax on hero
        window.addEventListener('scroll', () => {
            const hero = document.getElementById('hero');
            if (hero && window.pageYOffset < window.innerHeight) {
                hero.style.transform = `translateY(${window.pageYOffset * 0.18}px)`;
            }
        });
