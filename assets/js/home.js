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

        function openModalTarget(targetModal) {
            if (!targetModal) return;
            targetModal.classList.add('active');
            targetModal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
        }

        function closeModalTarget(targetModal) {
            if (!targetModal) return;
            targetModal.classList.remove('active');
            targetModal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
        }

        if (openModalBtn) openModalBtn.addEventListener('click', () => openModalTarget(instructionsModal));
        if (openStructureModalBtn) openStructureModalBtn.addEventListener('click', () => openModalTarget(structureModal));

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
            if (e.key === 'Escape') {
                closeModalTarget(instructionsModal);
                closeModalTarget(structureModal);
            }
        });

        // Scroll parallax on hero
        window.addEventListener('scroll', () => {
            const hero = document.getElementById('hero');
            if (hero && window.pageYOffset < window.innerHeight) {
                hero.style.transform = `translateY(${window.pageYOffset * 0.18}px)`;
            }
        });
