// Prisma Flow - App Logic (Mocked Prototype)

document.addEventListener('DOMContentLoaded', () => {
    initLogin();
    initMap();
    initTabs();
    initDynamicLayout();
    initSwipeGestures();
    window.collapseSheet(); // Inicia com a barra de ferramentas minimizada
});

// --- Login Check ---
function initLogin() {
    const form = document.getElementById('login-form');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const modal = document.getElementById('login-modal');
            modal.style.opacity = '0';
            modal.style.transition = 'opacity 0.5s ease';
            setTimeout(() => {
                modal.style.display = 'none';
                // Pede localização do usuário após login
                requestUserLocation();
            }, 500);
        });
    }
}

function requestUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                console.log('Localização obtida:', pos.coords.latitude, pos.coords.longitude);
                triggerToast('Localização obtida com sucesso.');
            },
            (err) => {
                console.log('Localização negada:', err.message);
                triggerToast('Localização não disponível. Usando posição padrão.');
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    }
}

// --- Map Initialization ---
let map;
function initMap() {
    // Coordenadas milimetricamente ajustadas para a topologia real do Porto
    // Pátio principal e loop ferroviário da Estrada de Ferro Carajás (Terra firme, litoral Leste da baía)
    const portLat = -2.5680;
    const portLng = -44.3650;

    map = L.map('map', {
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        touchZoom: true,
        scrollWheelZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        zoomSnap: 0.1, // Zoom ainda mais suave
        inertia: true, // Efeito de deslize ao soltar (estilo Google Maps)
        inertiaDeceleration: 3000,
        wheelPxPerZoomLevel: 60 // Mais sensibilidade no scroll
    }).setView([portLat, portLng], 14);

    // Carregando tiles base do CartoCDN.
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
    }).addTo(map);

    // Dicionário de locais do porto
    window.portLocations = {
        'virador': { lat: -2.5715, lng: -44.3600, name: 'Virador de Vagões', icon: 'ph-train', color: '#00d2ff' },
        'pier1': { lat: -2.5640, lng: -44.3615, name: 'Píer I', icon: 'ph-boat', color: '#ff007f' },
        'patio': { lat: -2.5760, lng: -44.3650, name: 'Pátio de Estocagem', icon: 'ph-circles-three-plus', color: '#ffdf00' },
        'admin': { lat: -2.5790, lng: -44.3580, name: 'Administração', icon: 'ph-buildings', color: '#00d2ff' }
    };

    // Plotar destinos fixos no mapa
    for (const key in portLocations) {
        const loc = portLocations[key];
        createCustomMarker(loc.lat, loc.lng, loc.icon, loc.color);
    }

    // Criar o marcador GPS atual do usuário realista (simples bolinha azul pulsante internamente)
    window.userMarker = null;
    const gpsIcon = L.divIcon({
        className: 'gps-marker',
        html: `<div style="width: 14px; height: 14px; background: var(--cyan); border: 2px solid white; border-radius: 50%; box-shadow: 0 0 10px rgba(0, 210, 255, 0.6);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });
    window.userMarker = L.marker([-2.5800, -44.3500], {icon: gpsIcon, zIndexOffset: 1000}).addTo(map);
    window.userPath = null;
}

function createCustomMarker(lat, lng, iconClass, color, isPulse = false) {
    const pulseHtml = isPulse ? `<div style="position: absolute; width: 100%; height: 100%; border-radius: 50%; box-shadow: 0 0 15px ${color}; animation: pulseMap 1.5s infinite"></div>` : '';
    
    // Injeção de keyframe dinamicamente se necessário, mas o box-shadow já ajuda.
    const customIcon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="position: relative; background: ${color}15; border: 2px solid ${color}; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(8px);">
                 ${pulseHtml}
                 <i class="ph-fill ${iconClass}" style="color: ${color}; font-size: 20px; text-shadow: 0 0 8px ${color}; z-index: 2;"></i>
               </div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
    });
    L.marker([lat, lng], {icon: customIcon}).addTo(map);
}

// --- Tabs Interactivity ---
function initTabs() {
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');
    const bottomSheet = document.querySelector('.bottom-sheet');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            bottomSheet.classList.remove('collapsed');

            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            const target = tab.getAttribute('data-target');
            document.getElementById(target).classList.add('active');
        });
    });

    const handle = document.querySelector('.drag-handle');
    if (handle) {
        handle.addEventListener('click', window.collapseSheet);
    }
}

window.collapseSheet = function() {
    const bottomSheet = document.querySelector('.bottom-sheet');
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');
    
    // Se o clique vier quando já estivermos interagindo ou não, ele retrai a barra.
    if (!bottomSheet.classList.contains('collapsed')) {
        bottomSheet.classList.add('collapsed');
        // Remove focus para neutralidade da interface fluida
        tabs.forEach(t => t.classList.remove('active'));
        contents.forEach(c => c.classList.remove('active'));
    }
};

// --- Gestos Dinâmicos e Adaptação de Interface ---
function initDynamicLayout() {
    const bottomSheet = document.querySelector('.bottom-sheet');
    const area = document.getElementById('notification-area');
    const qrBtn = document.getElementById('floating-qr-btn');
    const carpoolBtn = document.getElementById('floating-carpool-btn');
    
    function syncLayout() {
        const rect = bottomSheet.getBoundingClientRect();
        const distFromBottom = window.innerHeight - rect.top;
        area.style.bottom = (distFromBottom + 12) + 'px';
        
        // Position QR button aligned to right of bottom-sheet
        if (qrBtn) {
            qrBtn.style.bottom = (distFromBottom + 12) + 'px'; // Ligeiramente mais alto para destacar
            // Margem direita baseada no offset da tela e do container
            const sheetRightEnd = window.innerWidth - rect.right;
            qrBtn.style.left = 'auto';
            // Adiciona 12px de padding extra em relação à borda da bottom-sheet (para ficar "ancorado" na quina)
            qrBtn.style.right = (sheetRightEnd + 12) + 'px'; 
            qrBtn.style.transform = 'none';
        }
        
        // Position Carpool button aligned to left of bottom-sheet
        if (carpoolBtn) {
            carpoolBtn.style.bottom = (distFromBottom + 12) + 'px';
            carpoolBtn.style.right = 'auto';
            carpoolBtn.style.left = (rect.left + 12) + 'px';
            carpoolBtn.style.transform = 'none';
        }
        
        requestAnimationFrame(syncLayout);
    }
    requestAnimationFrame(syncLayout);
}

function initSwipeGestures() {
    const bottomSheet = document.querySelector('.bottom-sheet');
    const container = document.querySelector('.tab-content-container');
    let touchStartY = 0;

    bottomSheet.addEventListener('touchstart', e => {
        touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    bottomSheet.addEventListener('touchend', e => {
        let touchEndY = e.changedTouches[0].screenY;
        let delta = touchEndY - touchStartY;
        
        // Arrastar para Baixo (Contrair)
        if (delta > 40) {
            if (e.target.closest('.tab-content-container') && container.scrollTop > 5) return;
            window.collapseSheet();
        }
        
        // Empurrar para Cima (Expandir)
        if (delta < -40) {
            if (bottomSheet.classList.contains('collapsed')) {
                const navTab = document.querySelector('.tab[data-target="routing"]');
                if(navTab) navTab.click(); // Expande e foca em Navegação!
            }
        }
    }, { passive: true });
    
    // Retrai a barra quando clica ou arrasta pelo mapa
    if (map) {
        map.on('click', window.collapseSheet);
        map.on('dragstart', window.collapseSheet);
    }
}

// --- Dynamic Notification System ---
window.notificationHistory = [];

window.triggerToast = function(message) {
    const area = document.getElementById('notification-area');
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="ph-fill ph-info"></i> <span>${message}</span>`;
    
    area.appendChild(toast);
    
    // Salva no histórico
    const now = new Date();
    const timeStr = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
    window.notificationHistory.unshift({ message, time: timeStr });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
};

window.triggerEmergencyBanner = function() {
    const banner = document.getElementById('emergency-banner');
    banner.classList.remove('hidden');
    
    // Desenha nova rota amarela no mapa simbolizando desvio
    const redrawCoords = [
        [-2.5760, -44.3580], // Rota via oeste do pátio
        [-2.5740, -44.3640],
        [-2.5700, -44.3680]
    ];
    L.polyline(redrawCoords, { color: '#ffdf00', weight: 5, dashArray: '5, 10' }).addTo(map);
    triggerToast('O algoritmo remapeou sua rota. Siga a via secundária.');
};

window.closeBanner = function() {
    document.getElementById('emergency-banner').classList.add('hidden');
};

// --- Navigation & Routing ---
// Gera waypoints densos que seguem estritamente o traçado
function buildDenseRoute(start, end) {
    const waypoints = [];
    const numLegs = 8;
    const jitterScale = 0.0015;
    waypoints.push(start);
    for (let i = 1; i < numLegs; i++) {
        const t = i / numLegs;
        const lat = start.lat + (end.lat - start.lat) * t + (Math.random() - 0.5) * jitterScale;
        const lng = start.lng + (end.lng - start.lng) * t + (Math.random() - 0.5) * jitterScale;
        waypoints.push(L.latLng(lat, lng));
    }
    waypoints.push(end);
    return waypoints;
}

window.startNavigation = function(destId) {
    const dest = window.portLocations[destId];
    if(!dest) return;
    window.currentDestKey = destId;

    if(window.userPath) {
        map.removeLayer(window.userPath);
    }
    
    const start = window.userMarker.getLatLng();
    const end = L.latLng(dest.lat, dest.lng);
    const routeCoords = buildDenseRoute(start, end);
    
    window.userPath = L.polyline(
        routeCoords.map(p => [p.lat, p.lng]),
        { color: '#00d2ff', weight: 5, opacity: 0.85, lineJoin: 'round', lineCap: 'round' }
    ).addTo(map);
    triggerToast(`Navegando para ${dest.name}`);
    window.collapseSheet();

    // Mostra banner de navegação superior
    const navBanner = document.getElementById('nav-info-banner');
    navBanner.classList.remove('hidden');
    document.getElementById('nav-dest-name').innerText = dest.name;
    document.getElementById('nav-speed').innerHTML = '<i class="ph ph-speedometer"></i> 0 km/h';

    // Centraliza câmera
    map.fitBounds(L.latLngBounds([start, end]), { padding: [60, 60] });

    // Animação BEM LENTA — segue estritamente o polyline
    let currentSegment = 0;
    let segmentProgress = 0;
    const speedScale = 0.002; // Muito lento
    const totalSegments = routeCoords.length - 1;

    if(window.movementInterval) clearInterval(window.movementInterval);
    
    window.movementInterval = setInterval(() => {
        if(currentSegment >= totalSegments) {
            clearInterval(window.movementInterval);
            triggerToast(`Você chegou em: ${dest.name}`);
            stopNavigation();
            return;
        }

        const p1 = routeCoords[currentSegment];
        const p2 = routeCoords[currentSegment + 1];
        
        segmentProgress += speedScale;
        if(segmentProgress >= 1) {
            segmentProgress = 0;
            currentSegment++;
            return;
        }

        const lat = p1.lat + (p2.lat - p1.lat) * segmentProgress;
        const lng = p1.lng + (p2.lng - p1.lng) * segmentProgress;
        
        window.userMarker.setLatLng([lat, lng]);
        
        // Velocidade simulada realista (20-35 km/h)
        const varSpeed = Math.floor(20 + Math.random() * 15);
        document.getElementById('nav-speed').innerHTML = `<i class="ph ph-speedometer"></i> ${varSpeed} km/h`;
        
        // ETA decrescente
        const doneRatio = (currentSegment + segmentProgress) / totalSegments;
        const totalTimeSec = totalSegments / speedScale * 0.3; // tempo total estimado em segundos
        const remainingSec = totalTimeSec * (1 - doneRatio);
        const remainingMins = Math.max(1, Math.ceil(remainingSec / 60));
        document.getElementById('nav-eta').innerHTML = `<i class="ph ph-clock"></i> ${remainingMins} min`;

    }, 300); // Tick a cada 300ms — deslocamento suave e lento
};

window.stopNavigation = function() {
    document.getElementById('nav-info-banner').classList.add('hidden');
    if(window.movementInterval) clearInterval(window.movementInterval);
}

// --- Custom Report Feature ---
window.toggleCustomReport = function() {
    const expand = document.getElementById('custom-report-expand');
    expand.classList.toggle('hidden');
    if (!expand.classList.contains('hidden')) {
        const textarea = document.getElementById('custom-report-text');
        setTimeout(() => {
            textarea.focus();
            textarea.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }
}

window.sendCustomReport = function() {
    const textarea = document.getElementById('custom-report-text');
    if(!textarea.value.trim()) {
        triggerToast("Por favor, descreva o problema primeiro.");
        return;
    }
    textarea.value = '';
    document.getElementById('custom-report-expand').classList.add('hidden');
    triggerToast('Reporte Personalizado enviado com sucesso!');
    window.collapseSheet();
}

// --- Report Incident with Route Recalculation ---
window.oldRouteLayer = null;

window.reportIncident = function(message) {
    triggerToast(message);
    
    // If there's an active route, show it in red and recalculate
    if (window.userPath && window.movementInterval) {
        // Keep old route as red
        if (window.oldRouteLayer) map.removeLayer(window.oldRouteLayer);
        const oldLatLngs = window.userPath.getLatLngs();
        window.oldRouteLayer = L.polyline(oldLatLngs, {
            color: '#ef4444',
            weight: 5,
            opacity: 0.5,
            dashArray: '8, 8'
        }).addTo(map);
        
        // Rebuild route with slight deviation
        const currentPos = window.userMarker.getLatLng();
        const destKey = window.currentDestKey;
        if (destKey && window.portLocations[destKey]) {
            const dest = window.portLocations[destKey];
            // Offset mid-point to simulate detour
            const midLat = (currentPos.lat + dest.lat) / 2 + (Math.random() * 0.004 - 0.002);
            const midLng = (currentPos.lng + dest.lng) / 2 + (Math.random() * 0.004 - 0.002);
            
            const newRoute = buildDenseRoute(
                { lat: currentPos.lat, lng: currentPos.lng },
                { lat: dest.lat, lng: dest.lng }
            );
            // Inject detour midpoint
            const mid = Math.floor(newRoute.length / 2);
            newRoute.splice(mid, 0, { lat: midLat, lng: midLng });
            
            map.removeLayer(window.userPath);
            window.userPath = L.polyline(newRoute.map(p => [p.lat, p.lng]), {
                color: '#00d2ff', weight: 5, opacity: 0.8, smoothFactor: 2
            }).addTo(map);
            
            triggerToast('Rota recalculada. Desvio ativado.');
        }
    }
    window.collapseSheet();
}

// --- Camera Utility ---
window.activeStream = null;

async function startCamera(videoElementId) {
    try {
        const video = document.getElementById(videoElementId);
        if (!video) return;
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        video.srcObject = stream;
        window.activeStream = stream;
        // Hide hint icons when camera is active
        const body = video.closest('.cam-body');
        if (body) {
            body.querySelectorAll('.cam-hint-icon').forEach(el => el.style.display = 'none');
        }
    } catch (err) {
        console.log('Camera not available, using placeholder:', err.message);
    }
}

function stopCamera() {
    if (window.activeStream) {
        window.activeStream.getTracks().forEach(t => t.stop());
        window.activeStream = null;
    }
    // Reset video elements
    ['qr-video', 'cam-video'].forEach(id => {
        const v = document.getElementById(id);
        if (v) v.srcObject = null;
    });
    // Restore hint icons
    document.querySelectorAll('.cam-hint-icon').forEach(el => el.style.display = '');
}

// --- QR Fleet Feature (Fullscreen) ---
window.openFullscreenQR = function() {
    const modal = document.getElementById('fullscreen-qr-modal');
    modal.classList.remove('hidden');
    // Reset states
    const fail = document.getElementById('qr-fail-full');
    const success = document.getElementById('qr-success-full');
    const scanLine = document.querySelector('.scan-line-full');
    if (fail) fail.classList.add('hidden');
    if (success) success.classList.add('hidden');
    if (scanLine) scanLine.style.display = 'none';
    window.collapseSheet();
    startCamera('qr-video');
};

window.closeFullscreenQR = function() {
    document.getElementById('fullscreen-qr-modal').classList.add('hidden');
    const scanLine = document.querySelector('.scan-line-full');
    if (scanLine) scanLine.style.display = 'none';
    document.getElementById('qr-success-full')?.classList.add('hidden');
    document.getElementById('qr-fail-full')?.classList.add('hidden');
    stopCamera();
};

window.simulateQRScanFull = function() {
    const scanLine = document.querySelector('.scan-line-full');
    const fail = document.getElementById('qr-fail-full');
    const success = document.getElementById('qr-success-full');
    const captureBtn = document.getElementById('qr-capture-btn');

    // Hide previous states
    if (fail) fail.classList.add('hidden');
    if (success) success.classList.add('hidden');
    if (scanLine) scanLine.style.display = 'block';
    if (captureBtn) captureBtn.disabled = true;

    setTimeout(() => {
        if (scanLine) scanLine.style.display = 'none';
        if (captureBtn) captureBtn.disabled = false;

        // 25% chance of failure
        if (Math.random() < 0.25) {
            if (fail) fail.classList.remove('hidden');
            // Auto-hide fail after 2s
            setTimeout(() => fail?.classList.add('hidden'), 2000);
            return;
        }

        // Success: show Face ID overlay
        if (success) success.classList.remove('hidden');

        // Unlock navigation
        const locked = document.getElementById('nav-locked');
        const unlocked = document.getElementById('nav-unlocked');
        const badge = document.getElementById('vehicle-badge');
        const vehicleName = document.getElementById('vehicle-name');

        if (locked) locked.style.display = 'none';
        if (unlocked) unlocked.style.display = 'block';
        if (badge) badge.style.display = 'flex';
        if (vehicleName) vehicleName.textContent = 'Caminhonete V-402';

        triggerToast('Veículo vinculado: Caminhonete V-402.');

        // Auto-close after 2s and return to map
        setTimeout(() => {
            closeFullscreenQR();
        }, 2000);
    }, 2200);
};

// --- Dispatch Feature (Fullscreen Camera) ---
window.simulateCamera = function() {
    document.getElementById('camera-modal').classList.remove('hidden');
    startCamera('cam-video');
};

window.closeModal = function() {
    document.getElementById('camera-modal').classList.add('hidden');
    stopCamera();
};

window.confirmUnlock = function() {
    closeModal();
    triggerToast('Comprovante Digital salvo. A via foi destravada para a frota.');
    window.collapseSheet();
};

// --- Notifications Page ---
window.openNotifications = function() {
    const page = document.getElementById('notifications-page');
    const list = document.getElementById('notif-history-list');
    
    // Renderiza histórico
    if(window.notificationHistory.length === 0) {
        list.innerHTML = '<p class="notif-list-empty">Nenhuma notificação recente.</p>';
    } else {
        list.innerHTML = window.notificationHistory.map(n => `
            <div class="notif-item">
                <div class="notif-icon"><i class="ph-fill ph-info"></i></div>
                <div class="notif-content">
                    <p>${n.message}</p>
                    <span class="notif-time">${n.time}</span>
                </div>
            </div>
        `).join('');
    }
    
    page.classList.remove('hidden');
};

window.closeNotifications = function() {
    document.getElementById('notifications-page').classList.add('hidden');
};

const style = document.createElement('style');
style.innerHTML = `
@keyframes pulseMap {
    0% { transform: scale(1); opacity: 0.8; }
    100% { transform: scale(2); opacity: 0; }
}
`;
document.head.appendChild(style);

// --- Mobilidade sob Demanda (Carpool) ---
window.openCarpool = function() {
    const modal = document.getElementById('carpool-modal');
    // Recolhe a barra de tarefas principal
    window.collapseSheet();
    modal.classList.remove('hidden');
};

window.closeCarpool = function() {
    const modal = document.getElementById('carpool-modal');
    modal.classList.add('hidden');
};

window.requestCarpool = function() {
    const btn = document.getElementById('request-carpool-btn');
    if(!btn) return;
    
    // Animação do botão "Solicitando..."
    const originalHtml = btn.innerHTML;
    btn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Processando...';
    btn.classList.add('loading');
    
    triggerToast('Buscando veículos disponíveis para sua rota preditiva...');
    
    setTimeout(() => {
        btn.innerHTML = originalHtml;
        btn.classList.remove('loading');
        triggerToast('Um veículo está sendo redirecionado para o seu ponto!');
        window.closeCarpool();
        
        // Adiciona um sinal de exclamação no local do usuário
        if (window.userMarker) {
            const currentPos = window.userMarker.getLatLng();
            map.removeLayer(window.userMarker);
            
            const waitingIcon = L.divIcon({
                className: 'gps-marker waiting',
                html: `<div class="waiting-marker"><i class="ph-fill ph-warning"></i></div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });
            window.userMarker = L.marker(currentPos, {icon: waitingIcon, zIndexOffset: 1000}).addTo(map);
        }
    }, 1500);
};

window.joinCarpoolLayer1 = null;
window.joinCarpoolLayer2 = null;

window.joinCarpool = function(destId, vehicleName = "Veículo") {
    // Recolhe abas e janelas
    window.closeCarpool();
    
    // Limpa quaisquer rotas anteriores
    if (window.userPath) map.removeLayer(window.userPath);
    if (window.joinCarpoolLayer1) map.removeLayer(window.joinCarpoolLayer1);
    if (window.joinCarpoolLayer2) map.removeLayer(window.joinCarpoolLayer2);
    
    // Pega posição atual
    const startPos = window.userMarker ? window.userMarker.getLatLng() : L.latLng(-2.5800, -44.3500);
    const dest = window.portLocations[destId] || window.portLocations['admin'];
    
    // Ponto de encontro calculado (sólido ponto médio offset na pista mais próxima)
    const meetLat = startPos.lat + 0.0012;
    const meetLng = startPos.lng + 0.0008;
    const meetPoint = L.latLng(meetLat, meetLng);
    
    // Configura e Renderiza
    
    // 1. Rota de caminhada até o ponto de encontro de Pickup
    const walkRoute = [startPos, meetPoint];
    window.joinCarpoolLayer1 = L.polyline(walkRoute, {
        color: '#10b981', weight: 4, dashArray: '6, 6', opacity: 0.9, lineJoin: 'round', lineCap: 'round'
    }).addTo(map);
    
    // 2. Rota de condução até o destino com caminho detalhado
    const destPoint = L.latLng(dest.lat, dest.lng);
    const driveRoute = buildDenseRoute(meetPoint, destPoint);
    window.joinCarpoolLayer2 = L.polyline(driveRoute.map(p => [p.lat, p.lng]), {
        color: '#ff007f', weight: 5, opacity: 0.85, lineJoin: 'round', lineCap: 'round'
    }).addTo(map);
    
    // 3. Destaca os visuais na navegação (banner de informações)
    const navBanner = document.getElementById('nav-info-banner');
    navBanner.classList.remove('hidden');
    document.getElementById('nav-dest-name').innerText = "Vá para o Ponto de Coleta (" + vehicleName + ")";
    document.getElementById('nav-speed').innerHTML = '<i class="ph ph-sneaker"></i> Caminhada';
    document.getElementById('nav-eta').innerHTML = '<i class="ph ph-clock"></i> 2 min';
    
    // 4. Centraliza câmera exibindo todas as rotas
    map.fitBounds(L.latLngBounds([startPos, destPoint]), { padding: [60, 60] });
    
    // Marker extra no Ponto de Coleta
    L.circleMarker(meetPoint, { radius: 6, color: '#10b981', fillColor: '#fff', fillOpacity: 1 }).addTo(map);
    
    triggerToast(`Você foi adicionado à turma do ${vehicleName}. Siga a rota tracejada verde.`);
};
