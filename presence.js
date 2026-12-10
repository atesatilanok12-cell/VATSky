
(() => {
    let activeToken = null;
    let heartbeatTimer = null;

    async function heartbeat(token) {
        try {
            await fetch("/api/presence/heartbeat", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                }
            });
        } catch (error) {
            console.error("VATSky çevrimiçi bağlantısı:", error);
        }
    }

    function startPresence(token) {
        if (activeToken === token) return;

        activeToken = token;

        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
        }

        heartbeat(token);
        heartbeatTimer = setInterval(() => {
            heartbeat(token);
        }, 30000);
    }

    function stopPresence() {
        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
        }

        activeToken = null;
    }

    setInterval(() => {
        const token = localStorage.getItem("vatsky_token");

        if (token) {
            startPresence(token);
        } else {
            stopPresence();
        }
    }, 3000);

    const token = localStorage.getItem("vatsky_token");
    if (token) startPresence(token);
})();
