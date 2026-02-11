
(function() {
    function init() {
        const currentScript = document.currentScript;
        if (!currentScript) return;

        const agentId = currentScript.getAttribute('data-agent-id');
        
        if (!agentId || agentId === 'null' || agentId === 'undefined') {
            console.error("CoReply Widget Error: 'data-agent-id' attribute is missing or invalid.");
            return;
        }

        const autoOpen = currentScript.getAttribute('data-auto-open') === 'true';
        const delay = parseInt(currentScript.getAttribute('data-delay') || '0', 10);
        const position = currentScript.getAttribute('data-position') || 'right';
        
        // Calculate dynamic origin based on where this script is hosted
        const scriptSrc = currentScript.src;
        const url = new URL(scriptSrc);
        const baseUrl = url.origin;

        // Prevent duplicate injection
        if (document.getElementById('coreply-widget-container')) return;

        const container = document.createElement('div');
        container.id = 'coreply-widget-container';
        container.style.position = 'fixed';
        container.style.bottom = '20px';
        container.style[position] = '20px';
        container.style.zIndex = '999999';
        container.style.width = '80px'; // Initial button size
        container.style.height = '80px';
        container.style.transition = 'width 0.3s ease, height 0.3s ease';
        container.style.overflow = 'visible'; 
        container.style.backgroundColor = 'transparent';

        const iframe = document.createElement('iframe');
        iframe.src = `${baseUrl}/?chat=${agentId}&embed=true`;
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        iframe.style.backgroundColor = 'transparent';
        iframe.allow = 'microphone'; // Allow voice input
        iframe.setAttribute('allowtransparency', 'true');

        container.appendChild(iframe);
        document.body.appendChild(container);

        // Simple message handler to toggle state (expand/collapse)
        window.addEventListener('message', function(event) {
            if (event.data === 'expand') {
                container.style.width = '400px';
                container.style.height = '700px';
                container.style.maxHeight = '90vh';
                container.style.maxWidth = '90vw';
            } else if (event.data === 'collapse') {
                container.style.width = '80px';
                container.style.height = '80px';
            }
        });

        if (autoOpen) {
            setTimeout(() => {
                container.style.width = '400px';
                container.style.height = '700px';
                container.style.maxHeight = '90vh';
                container.style.maxWidth = '90vw';
                // Tell the iframe to open the chat window
                iframe.contentWindow.postMessage('open', '*');
            }, delay * 1000);
        }
    }

    if (document.readyState === 'complete') {
        init();
    } else {
        window.addEventListener('load', init);
    }
})();
