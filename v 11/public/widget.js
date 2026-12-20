
(function() {
    const scriptElement = document.currentScript ||
        Array.from(document.getElementsByTagName('script')).find((script) => {
            const src = script.getAttribute('src') || '';
            return src.includes('/widget.js') || src.endsWith('widget.js');
        });

    function init(currentScript) {
        if (!currentScript) {
            console.error("CoReply Widget Error: Unable to detect embed script element.");
            return;
        }

        const agentId = currentScript.getAttribute('data-agent-id');
        
        if (!agentId || agentId === 'null' || agentId === 'undefined') {
            console.error("CoReply Widget Error: 'data-agent-id' attribute is missing or invalid.");
            return;
        }

        const autoOpen = currentScript.getAttribute('data-auto-open') === 'true';
        const delay = parseInt(currentScript.getAttribute('data-delay') || '0', 10);
        const position = (currentScript.getAttribute('data-position') || 'right').toLowerCase();
        const anchorSide = (position === 'left') ? 'left' : 'right';
        const oppositeSide = (anchorSide === 'left') ? 'right' : 'left';
        
        // Calculate dynamic origin based on where this script is hosted
        const scriptSrc = currentScript.src;
        const url = new URL(scriptSrc);
        const baseUrl = url.origin;

        // Prevent duplicate injection
        if (document.getElementById('coreply-widget-container')) return;

        // ── Wrapper: handles positioning only (never blocks clicks when idle) ──
        const container = document.createElement('div');
        container.id = 'coreply-widget-container';
        container.style.cssText = [
            'position:fixed',
            'bottom:20px',
            anchorSide + ':20px',
            oppositeSide + ':auto',
            'z-index:2147483647',           // max z-index
            'width:88px',
            'height:88px',
            'overflow:visible',
            'background:transparent',
            'pointer-events:none',          // ← safe default; turned on per state
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'transition:none' : 'transition:width 200ms ease-out,height 200ms ease-out',
        ].join(';');

        const iframe = document.createElement('iframe');
        iframe.title = 'Customer support chat';
        iframe.src = `${baseUrl}/?chat=${agentId}&embed=true`;
        iframe.style.cssText = [
            'width:100%',
            'height:100%',
            'border:none',
            'border-radius:28px',
            'overflow:hidden',
            'background:transparent',
            'display:block',
            'box-sizing:border-box',
            'contain:layout paint',
            'pointer-events:auto',          // iframe itself always clickable
        ].join(';');
        iframe.allow = 'microphone';
        iframe.setAttribute('allowtransparency', 'true');

        container.appendChild(iframe);
        document.body.appendChild(container);

        // ── State helpers ──────────────────────────────────────────────────────
        const setCollapsed = () => {
            container.style.width = '88px';
            container.style.height = '88px';
            container.style.maxWidth = '';
            container.style.maxHeight = '';
            container.style.minHeight = '';
            container.style[anchorSide] = '20px';
            container.style[oppositeSide] = 'auto';
            // Only the iframe circle is interactive; no overlay blocker
            container.style.pointerEvents = 'none';
            iframe.style.boxShadow = 'none';
            iframe.style.borderRadius = '28px';
            iframe.style.pointerEvents = 'auto';
        };

        const setGreeting = () => {
            // Tall enough for bubble (≈120px) + gap (70px) + launcher (60px) + padding
            container.style.width = '320px';
            container.style.height = '300px';
            container.style.maxWidth = 'calc(100vw - 24px)';
            container.style.maxHeight = 'calc(100vh - 24px)';
            container.style.minHeight = '';
            container.style[anchorSide] = '20px';
            container.style[oppositeSide] = 'auto';
            // Container is transparent/click-through, but the iframe inside stays clickable.
            // CSS: parent pointer-events:none + child pointer-events:auto = child is still interactive.
            container.style.pointerEvents = 'none';
            iframe.style.boxShadow = '0 12px 40px rgba(15, 23, 42, 0.10)';
            iframe.style.borderRadius = '28px';
            iframe.style.pointerEvents = 'auto';
        };

        const setExpanded = () => {
            container.style.width = '400px';
            container.style.height = '700px';
            container.style.minHeight = '';
            container.style.maxHeight = 'calc(90vh - 20px)';
            container.style.maxWidth = 'calc(100vw - 24px)';
            // Re-assert anchor so WordPress body-transforms don't shift it
            container.style[anchorSide] = '20px';
            container.style[oppositeSide] = 'auto';
            container.style.pointerEvents = 'auto';
            iframe.style.boxShadow = '0 12px 40px rgba(15, 23, 42, 0.10)';
            iframe.style.borderRadius = '28px';
            iframe.style.pointerEvents = 'auto';
        };

        const setMinimizedCall = () => {
            container.style.width = '380px';
            container.style.height = '110px';
            container.style.maxWidth = 'calc(100vw - 24px)';
            container.style.maxHeight = 'calc(100vh - 24px)';
            container.style.minHeight = '';
            container.style.pointerEvents = 'none';
            iframe.style.boxShadow = 'none';
            iframe.style.borderRadius = '28px';
            iframe.style.pointerEvents = 'auto';
        };

        // ── Message bridge (iframe → parent) ──────────────────────────────────
        window.addEventListener('message', function(event) {
            // Accept only from our iframe origin
            if (event.source !== iframe.contentWindow) return;
            switch (event.data) {
                case 'expand':           setExpanded();  break;
                case 'call-minimize':    setMinimizedCall(); break;
                case 'greeting-expand':  setGreeting();  break;
                case 'greeting-collapse':
                case 'collapse':         setCollapsed(); break;
            }
        }, false);

        // ── Auto-open with delay (race-condition safe) ─────────────────────────
        if (autoOpen) {
            let iframeReady = false;
            let pendingOpen = false;

            const doOpen = () => {
                setExpanded();
                iframe.contentWindow.postMessage('open', '*');
            };

            iframe.addEventListener('load', () => {
                iframeReady = true;
                if (pendingOpen) doOpen();
            });

            setTimeout(() => {
                if (iframeReady) {
                    doOpen();
                } else {
                    pendingOpen = true; // will fire once iframe fires 'load'
                }
            }, delay * 1000);
        }
    }

    if (document.readyState === 'complete') {
        init(scriptElement);
    } else {
        window.addEventListener('load', () => init(scriptElement));
    }
})();
