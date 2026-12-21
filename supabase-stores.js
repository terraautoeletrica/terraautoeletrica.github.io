const MERCHANT_PIX_KEY = "43999341218";

function getMerchantPixKey() {
    const custom = String(window.ONTA_BARATTO_PIX_KEY || MERCHANT_PIX_KEY || "").trim();
    if (custom) return custom;
    const fallbackPhone = String(typeof SUPPORT_WHATSAPP !== "undefined" ? SUPPORT_WHATSAPP : "").replace(/^55/, "");
    return fallbackPhone || "43999341218";
}

function syncCreatedStorePixUI() {
    const pixDisplay = document.getElementById("createdStorePixDisplay");
    const copyBtn = document.getElementById("copyPixKeyBtn");
    const copyText = document.getElementById("copyPixKeyBtnText");
    const key = getMerchantPixKey();

    if (pixDisplay) {
        if ("value" in pixDisplay) {
            pixDisplay.value = key;
        } else {
            pixDisplay.textContent = key;
        }
    }
    if (copyBtn) {
        copyBtn.disabled = false;
        copyBtn.classList.remove("opacity-50", "cursor-not-allowed");
    }
    if (copyText) {
        copyText.textContent = "Copiar Chave Pix";
    }
}

async function copyMerchantPixKey() {
    const key = getMerchantPixKey();
    const pixDisplay = document.getElementById("createdStorePixDisplay");

    let copied = false;

    if (pixDisplay && typeof pixDisplay.select === "function") {
        try {
            pixDisplay.focus();
            pixDisplay.select();
            pixDisplay.setSelectionRange(0, key.length);
            copied = document.execCommand("copy");
        } catch (_) {}
    }

    if (!copied && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
            await navigator.clipboard.writeText(key);
            copied = true;
        } catch (_) {}
    }

    if (!copied) {
        try {
            const container = document.getElementById("createdStorePinBox") || document.body;
            const temp = document.createElement("input");
            temp.type = "text";
            temp.value = key;
            temp.setAttribute("readonly", "");
            temp.style.position = "fixed";
            temp.style.top = "0";
            temp.style.left = "0";
            temp.style.opacity = "0.01";
            container.appendChild(temp);
            temp.focus();
            temp.select();
            temp.setSelectionRange(0, key.length);
            copied = document.execCommand("copy");
            container.removeChild(temp);
        } catch (_) {}
    }

    if (copied) {
        const copyText = document.getElementById("copyPixKeyBtnText");
        if (copyText) {
            copyText.textContent = "Chave Pix Copiada!";
            setTimeout(() => {
                if (copyText) copyText.textContent = "Copiar Chave Pix";
            }, 2500);
        }
        showToast(`Chave Pix copiada: ${key}`);
    } else {
        showToast(`Copie a chave Pix: ${key}`);
    }
}

const SUPABASE_URL = "https://lbmwslaxxlfwbfifnazj.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_aZDiAg1tWDfPPxOuK7m_Jw_uUHjbTOR";
const DEFAULT_ADMIN_PIN = "947825";
const STORAGE_ADMIN_PIN_KEY = "ontabaratto_admin_pin_v2";
const NETWORK_TIMEOUT_MS = 3000;

async function executarComLimiteTempo(promessa, fallbackValue = null, ms = NETWORK_TIMEOUT_MS) {
    if (typeof window.comTimeout === "function") {
        return window.comTimeout(promessa, ms, fallbackValue);
    }
    let timer = null;
    try {
        return await Promise.race([
            Promise.resolve(promessa),
            new Promise((resolve) => {
                timer = setTimeout(() => resolve(fallbackValue), ms);
            })
        ]);
    } catch (_) {
        return fallbackValue;
    } finally {
        if (timer !== null) clearTimeout(timer);
    }
}

async function requisicaoComLimiteTempo(url, opcoes = {}, ms = NETWORK_TIMEOUT_MS) {
    if (typeof window.fetchComTimeout === "function") {
        return window.fetchComTimeout(url, opcoes, ms);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await fetch(url, { ...opcoes, signal: controller.signal });
    } catch (_) {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

function getActiveAdminPin() {
    try {
        const saved = localStorage.getItem(STORAGE_ADMIN_PIN_KEY);
        if (saved && /^\d{4,8}$/.test(saved.trim())) {
            return saved.trim();
        }
    } catch (_) {}
    return DEFAULT_ADMIN_PIN;
}

function setActiveAdminPin(newPin) {
    const clean = String(newPin || "").replace(/\D/g, "");
    if (!/^\d{4,8}$/.test(clean)) return false;
    try {
        localStorage.setItem(STORAGE_ADMIN_PIN_KEY, clean);
    } catch (_) {}
    return true;
}
const SUPPORT_WHATSAPP = "5543999341218";

const FREE_TRIAL_DAYS = 90;
const FREE_DAILY_OFFER_LIMIT = 1;
const PAID_PLAN_CYCLE_DAYS = 30;
const PAID_PLAN_WARN_DAYS = 5;

function getPaidCycleAnchorIso(store) {
    if (!store) return null;
    return store.planStartedAt || store.plan_started_at || store.createdAt || null;
}

function getPaidCycleInfo(store, nowMs = Date.now()) {
    const plan = getEffectivePlanForStore(store);
    const cfg = getPlanConfig(plan);
    if (!store || !cfg.isPaid) {
        return {
            isPaidPlan: false,
            anchorIso: null,
            elapsedDays: 0,
            remainingDays: null,
            isNearExpiry: false,
            isExpired: false
        };
    }

    const anchorIso = getPaidCycleAnchorIso(store);
    const anchorMs = anchorIso ? new Date(anchorIso).getTime() : nowMs;
    const safeAnchorMs = isNaN(anchorMs) ? nowMs : anchorMs;
    const elapsedDays = Math.max(0, Math.floor((nowMs - safeAnchorMs) / (24 * 3600 * 1000)));
    const remainingDays = Math.max(0, PAID_PLAN_CYCLE_DAYS - elapsedDays);
    const isExpired = elapsedDays >= PAID_PLAN_CYCLE_DAYS;
    const isNearExpiry = !isExpired && remainingDays <= PAID_PLAN_WARN_DAYS;

    return {
        isPaidPlan: true,
        anchorIso,
        elapsedDays,
        remainingDays,
        isNearExpiry,
        isExpired
    };
}

function isPaidPlanExpired(store) {
    return Boolean(getPaidCycleInfo(store).isExpired);
}

function buildRenewalRequestWhatsappUrl(store) {
    const planId = getEffectivePlanForStore(store);
    const cfg = getPlanConfig(planId);
    const maskedDoc = maskDocumentForDisplay(store?.document);
    const text = encodeURIComponent(
        `Olá! O ciclo de 30 dias do plano *${cfg.shortLabel}* da loja *${store?.name || ""}* no *OnTáBaratto* venceu e solicito a renovação.\n` +
            (store?.storePin ? `• PIN da loja: *${store.storePin}*\n` : "") +
            (maskedDoc ? `• Doc: ${maskedDoc}\n` : "") +
            `Vou encaminhar o comprovante de pagamento em seguida.`
    );
    return `https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`;
}

const PLAN_CONFIG = {
    free: {
        id: "free",
        label: "Free (90d)",
        shortLabel: "Free (90d)",
        price: 0,
        maxActiveOffers: null,
        dailyLimit: FREE_DAILY_OFFER_LIMIT,
        isPaid: false,
        canWhatsapp: true,
        canRoute: false,
        canHighlight: false,
        canSchedule: false
    },
    master_1: {
        id: "master_1",
        label: "Master 1 (15 ofertas • R$ 89,90 mensais)",
        shortLabel: "Master 1 (15 ofertas • R$ 89,90 mensais)",
        price: 89.9,
        maxActiveOffers: 15,
        dailyLimit: null,
        isPaid: true,
        canWhatsapp: true,
        canRoute: true,
        canHighlight: true,
        canSchedule: true
    },
    master_2: {
        id: "master_2",
        label: "Master 2 (10 ofertas • R$ 59,90 mensais)",
        shortLabel: "Master 2 (10 ofertas • R$ 59,90 mensais)",
        price: 59.9,
        maxActiveOffers: 10,
        dailyLimit: null,
        isPaid: true,
        canWhatsapp: true,
        canRoute: true,
        canHighlight: true,
        canSchedule: false
    },
    basico: {
        id: "basico",
        label: "Básico (05 ofertas • R$ 39,90 mensais)",
        shortLabel: "Básico (05 ofertas • R$ 39,90 mensais)",
        price: 39.9,
        maxActiveOffers: 5,
        dailyLimit: null,
        isPaid: true,
        canWhatsapp: true,
        canRoute: true,
        canHighlight: false,
        canSchedule: false
    }
};

function canStoreUseHighlight(store) {
    if (isPaidPlanExpired(store)) return false;
    const cfg = getPlanConfig(getEffectivePlanForStore(store));
    return Boolean(cfg.canHighlight);
}

function canStoreUseRoute(store) {
    const cfg = getPlanConfig(getEffectivePlanForStore(store));
    return Boolean(cfg.canRoute);
}

function canStoreUseWhatsapp(store) {
    const cfg = getPlanConfig(getEffectivePlanForStore(store));
    return Boolean(cfg.canWhatsapp);
}

function canStoreUseSchedule(store) {
    if (isPaidPlanExpired(store)) return false;
    const cfg = getPlanConfig(getEffectivePlanForStore(store));
    return Boolean(cfg.canSchedule);
}

const STORAGE_STORES_KEY = "ontabaratto_stores_cache_v1";
const STORAGE_CITIES_KEY = "ontabaratto_cities_cache_v1";

let supabaseClient = null;
try {
    if (
        SUPABASE_URL &&
        SUPABASE_ANON_KEY &&
        window.supabase &&
        typeof window.supabase.createClient === "function"
    ) {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
} catch (e) {
    console.warn("Supabase sem conexão:", e);
}

const INITIAL_CITIES = [
    { id: "centenario", name: "Centenário do Sul", lat: -22.8206, lng: -51.5944, zoom: 15 }
];

const TOP_SHORTCUT_IDS = ["carnes", "hortifruti", "mercearia", "bebidas"];

const CATEGORIES = [
    { id: "todas", label: "Todas", icon: "🔥" },
    { id: "carnes", label: "Carnes", icon: "🥩" },
    { id: "acougue_peixaria", label: "Açougue & Peixaria", icon: "🐟" },
    { id: "hortifruti", label: "Hortifrúti", icon: "🥬" },
    { id: "mercearia", label: "Mercearia", icon: "🛒" },
    { id: "padaria", label: "Padaria", icon: "🥖" },
    { id: "bebidas", label: "Bebidas", icon: "🍺" },
    { id: "restaurante", label: "Restaurante", icon: "🍽️" },
    { id: "conveniencia", label: "Conveniência", icon: "🏪" },
    { id: "pizzaria", label: "Pizzaria", icon: "🍕" },
    { id: "cafeteria", label: "Cafeteria & Doceria", icon: "☕" },
    { id: "lanches", label: "Lanches", icon: "🍔" },
    { id: "sorvete", label: "Sorvete & Açaí", icon: "🍦" },
    { id: "naturais", label: "Produtos Naturais & Suplementos", icon: "🌿" },
    { id: "internet", label: "Internet & Telecom", icon: "📶" },
    { id: "agropet", label: "Agro & Pet", icon: "🌾" },
    { id: "construcao", label: "Construção e Acabamento", icon: "🧱" },
    { id: "ferragens", label: "Ferragens & Ferramentas", icon: "🔧" },
    { id: "moveis_eletro", label: "Móveis e Eletrodomésticos", icon: "🛋️" },
    { id: "automotivo", label: "Auto & Moto", icon: "🚗" },
    { id: "bicicletas", label: "Bicicletas & Mobilidade", icon: "🚲" },
    { id: "gas_agua", label: "Gás & Água", icon: "🔥" },
    { id: "farmacia", label: "Farmácia", icon: "💊" },
    { id: "saude", label: "Saúde & Clínicas", icon: "🦷" },
    { id: "beleza", label: "Beleza & Estética", icon: "💇" },
    { id: "maquiagem", label: "Maquiagem & Cosméticos", icon: "💄" },
    { id: "perfumaria", label: "Perfumaria", icon: "🧴" },
    { id: "fitness", label: "Academia & Fitness", icon: "🏋️" },
    { id: "moda", label: "Moda & Calçados", icon: "👕" },
    { id: "infantil", label: "Infantil & Brinquedos", icon: "👶" },
    { id: "bijuterias_joias", label: "Bijuterias & Joias", icon: "💍" },
    { id: "otica", label: "Ótica & Joalheria", icon: "👓" },
    { id: "casa", label: "Casa & Utilidades", icon: "🏠" },
    { id: "limpeza", label: "Limpeza & Embalagens", icon: "🧼" },
    { id: "floricultura", label: "Floricultura", icon: "💐" },
    { id: "papelaria", label: "Papelaria & Presentes", icon: "🎁" },
    { id: "grafica", label: "Fotografia & Gráfica", icon: "📸" },
    { id: "festas", label: "Festas & Eventos", icon: "🎉" },
    { id: "eletronicos", label: "Eletrônicos", icon: "📱" },
    { id: "educacao", label: "Educação & Cursos", icon: "📚" },
    { id: "viagens", label: "Viagens & Turismo", icon: "🧳" },
    { id: "escritorios", label: "Jurídico & Contabilidade", icon: "⚖️" },
    { id: "manutencao", label: "Chaveiro & Manutenção", icon: "🔑" },
    { id: "servicos", label: "Serviços", icon: "🛠️" }
];

const CATEGORY_EMOJI = Object.fromEntries(
    CATEGORIES.filter((c) => c.id !== "todas").map((c) => [c.id, c.icon])
);

const SMART_PRODUCT_CATALOG = [
    { name: "Picanha Bovina Fatiada", category: "carnes", unit: "kg", tags: "carne churrasco boi" },
    { name: "Contrafilé Bovino Resfriado", category: "carnes", unit: "kg", tags: "carne bife churrasco" },
    { name: "Costela Minga Bovina", category: "carnes", unit: "kg", tags: "carne churrasco" },
    { name: "Alcatra Bovina Sem Osso", category: "carnes", unit: "kg", tags: "carne bife" },
    { name: "Acém Bovino Moído ou em Pedaço", category: "carnes", unit: "kg", tags: "carne moida panela" },
    { name: "Coxa e Sobrecoxa de Frango", category: "carnes", unit: "kg", tags: "frango ave" },
    { name: "Peito de Frango Sem Osso", category: "carnes", unit: "kg", tags: "frango file" },
    { name: "Linguiça Toscana Artesanal", category: "carnes", unit: "kg", tags: "churrasco porco suina" },
    { name: "Bisteca Suína Fresca", category: "carnes", unit: "kg", tags: "porco suina" },
    { name: "Tomate Italiano Extra", category: "hortifruti", unit: "kg", tags: "salada verdura" },
    { name: "Batata Lavada Especial", category: "hortifruti", unit: "kg", tags: "legume" },
    { name: "Cebola Nacional", category: "hortifruti", unit: "kg", tags: "tempero legume" },
    { name: "Banana Nanica Climatizada", category: "hortifruti", unit: "dz", tags: "fruta" },
    { name: "Maçã Gala Nacional", category: "hortifruti", unit: "kg", tags: "fruta" },
    { name: "Laranja Pera Rio", category: "hortifruti", unit: "kg", tags: "fruta suco" },
    { name: "Alface Crespa / Americana", category: "hortifruti", unit: "un", tags: "salada folha" },
    { name: "Arroz Branco Tipo 1 (5kg)", category: "mercearia", unit: "pct", tags: "cesta basica" },
    { name: "Feijão Carioca Tipo 1 (1kg)", category: "mercearia", unit: "pct", tags: "cesta basica" },
    { name: "Óleo de Soja 900ml", category: "mercearia", unit: "un", tags: "cozinha" },
    { name: "Café Torrado e Moído 500g", category: "mercearia", unit: "pct", tags: "manha" },
    { name: "Açúcar Cristal 5kg", category: "mercearia", unit: "pct", tags: "doce" },
    { name: "Leite Integral UHT 1L", category: "mercearia", unit: "L", tags: "caixinha" },
    { name: "Sabão em Pó 1,6kg", category: "mercearia", unit: "un", tags: "limpeza roupa" },
    { name: "Papel Higiênico Folha Dupla (12 un)", category: "mercearia", unit: "pct", tags: "higiene" },
    { name: "Pão Francês Quentinho", category: "padaria", unit: "kg", tags: "pao cafe manha" },
    { name: "Bolo Caseiro (Fubá / Chocolate / Cenoura)", category: "padaria", unit: "un", tags: "confeitaria cafe" },
    { name: "Salgado Assado / Coxinha Grande", category: "padaria", unit: "un", tags: "lanche" },
    { name: "Presunto Cozido Fatiado (100g)", category: "padaria", unit: "un", tags: "frios" },
    { name: "Queijo Mussarela Fatiado (100g)", category: "padaria", unit: "un", tags: "frios" },
    { name: "Cerveja Pilsen Lata 350ml (Fardo 12 un)", category: "bebidas", unit: "cx", tags: "cerveja gelada" },
    { name: "Cerveja Puro Malte Lata 350ml (Fardo 12 un)", category: "bebidas", unit: "cx", tags: "cerveja gelada" },
    { name: "Refrigerante Cola 2L", category: "bebidas", unit: "un", tags: "refri" },
    { name: "Carvão Vegetal 4kg", category: "bebidas", unit: "pct", tags: "churrasco" },
    { name: "Saco de Gelo Cubo 5kg", category: "bebidas", unit: "pct", tags: "churrasco festa" },
    { name: "Pizza Grande (8 Fatias) + Refrigerante 2L", category: "lanches", unit: "un", tags: "pizzaria jantar" },
    { name: "X-Salada / X-Bacon Artesanal", category: "lanches", unit: "un", tags: "hamburguer lanche" },
    { name: "Combo 2 X-Burguer + Batata Frita", category: "lanches", unit: "un", tags: "hamburguer lanche" },
    { name: "Porção de Tilápia Frita com Fritas", category: "lanches", unit: "un", tags: "petisco" },
    { name: "Marmitex Executiva Completa", category: "lanches", unit: "un", tags: "almoco comida" },
    { name: "Copo de Açaí 500ml com Acompanhamentos", category: "lanches", unit: "un", tags: "sorvete" },
    { name: "Ração Cães Adultos 15kg", category: "agropet", unit: "pct", tags: "cachorro pet" },
    { name: "Ração Gatos Castrados 10kg", category: "agropet", unit: "pct", tags: "gato pet" },
    { name: "Banho e Tosa Higiênica (Porte Pequeno)", category: "agropet", unit: "serv", tags: "pet cachorro" },
    { name: "Milho em Grão Saco 40kg", category: "agropet", unit: "pct", tags: "sitio racao" },
    { name: "Antipulgas e Carrapatos", category: "agropet", unit: "un", tags: "veterinaria pet" },
    { name: "Cimento CP-II 50kg", category: "construcao", unit: "un", tags: "obra pedreiro" },
    { name: "Tinta Acrílica Fosca Lata 18L", category: "construcao", unit: "un", tags: "pintura casa" },
    { name: "Argamassa AC-I 20kg", category: "construcao", unit: "pct", tags: "piso obra" },
    { name: "Lâmpada LED Bulbo 9W", category: "construcao", unit: "un", tags: "eletrica luz" },
    { name: "Mangueira de Jardim Trançada 20m", category: "construcao", unit: "un", tags: "quintal" },
    { name: "Troca de Óleo + Filtro (Motor 1.0 / 1.4 / 1.6)", category: "automotivo", unit: "serv", tags: "carro mecanica" },
    { name: "Bateria Automotiva 60Ah (À Base de Troca)", category: "automotivo", unit: "un", tags: "carro auto eletrica" },
    { name: "Alinhamento e Balanceamento Completo", category: "automotivo", unit: "serv", tags: "pneu carro" },
    { name: "Lavagem Completa (Carro Passeio)", category: "automotivo", unit: "serv", tags: "lava jato" },
    { name: "Pneu Aro 14 / Aro 15", category: "automotivo", unit: "un", tags: "carro borracheiro" },
    { name: "Botijão de Gás de Cozinha P13 (Entrega Rápida)", category: "gas_agua", unit: "un", tags: "gas cozinha" },
    { name: "Galão de Água Mineral 20L (Recarga)", category: "gas_agua", unit: "un", tags: "agua" },
    { name: "Fardo Água Mineral Sem Gás 500ml (12 un)", category: "gas_agua", unit: "cx", tags: "agua" },
    { name: "Fralda Descartável Pacote Mega", category: "farmacia", unit: "pct", tags: "bebe" },
    { name: "Protetor Solar FPS 50 200ml", category: "farmacia", unit: "un", tags: "pele sol" },
    { name: "Kit Shampoo + Condicionador", category: "farmacia", unit: "un", tags: "cabelo higiene" },
    { name: "Camiseta Masculina Algodão", category: "moda", unit: "un", tags: "roupa" },
    { name: "Calça Jeans Feminina / Masculina", category: "moda", unit: "un", tags: "roupa" },
    { name: "Tênis Casual / Esportivo", category: "moda", unit: "un", tags: "calcado sapato" },
    { name: "Película 3D + Capa Protetora", category: "eletronicos", unit: "un", tags: "celular smartphone" },
    { name: "Carregador Turbo Completo (Cabo + Fonte)", category: "eletronicos", unit: "un", tags: "celular" },
    { name: "Fone de Ouvido Bluetooth", category: "eletronicos", unit: "un", tags: "som celular" },
    { name: "Corte de Cabelo Masculino + Barba", category: "servicos", unit: "serv", tags: "barbearia salao" },
    { name: "Manicure e Pedicure Completo", category: "servicos", unit: "serv", tags: "salao beleza" },
    { name: "Limpeza de Ar-Condicionado Split", category: "servicos", unit: "serv", tags: "manutencao" },
    { name: "Pote de Sorvete 2 Litros (Sabores Diversos)", category: "sorvete", unit: "un", tags: "sorveteria gelado sobremesa" },
    { name: "Picolé Fruta ou Cremoso (Unidade)", category: "sorvete", unit: "un", tags: "sorveteria picole gelado" },
    { name: "Milk-Shake 500ml (Chocolate / Morango / Ovomaltine)", category: "sorvete", unit: "un", tags: "sorveteria shake" },
    { name: "Barca de Açaí Completa com Frutas e Complementos", category: "sorvete", unit: "un", tags: "acai sorveteria" },
    { name: "Internet Fibra Óptica 500 Mega + Wi-Fi Grátis", category: "internet", unit: "serv", tags: "provedor fibra wifi banda larga" },
    { name: "Internet Fibra Óptica 700 Mega + Instalação Grátis", category: "internet", unit: "serv", tags: "provedor fibra wifi" },
    { name: "Combo Internet Fibra + TV / Streaming", category: "internet", unit: "serv", tags: "provedor fibra tv" },
    { name: "Chip Pré-Pago / Recarga de Celular", category: "internet", unit: "un", tags: "telefonia chip dados" },
    { name: "Escova + Hidratação Capilar Completa", category: "beleza", unit: "serv", tags: "salao cabelo estetica" },
    { name: "Design de Sobrancelhas com Henna", category: "beleza", unit: "serv", tags: "estetica salao" },
    { name: "Limpeza de Pele Profunda", category: "beleza", unit: "serv", tags: "estetica facial" },
    { name: "Jogo de Panelas Antiaderente 5 Peças", category: "casa", unit: "un", tags: "cozinha utilidades" },
    { name: "Jogo de Lençol Casal / Queen", category: "casa", unit: "un", tags: "cama mesa banho" },
    { name: "Kit Material Escolar / Caderno Universitário", category: "papelaria", unit: "un", tags: "escola escritorio" },
    { name: "Cesta de Presente / Café da Manhã", category: "papelaria", unit: "un", tags: "presente aniversario" },
    { name: "Piso Porcelanato Retificado (m²)", category: "construcao", unit: "un", tags: "acabamento revestimento piso obra" },
    { name: "Revestimento Cerâmico Parede / Banheiro (m²)", category: "construcao", unit: "un", tags: "acabamento azulejo obra" },
    { name: "Rejunte Flexível 1kg (Várias Cores)", category: "construcao", unit: "pct", tags: "acabamento piso" },
    { name: "Torneira Gourmet / Misturador Cozinha", category: "construcao", unit: "un", tags: "acabamento hidraulica" },
    { name: "Chuveiro Elétrico / Ducha Multitemperaturas", category: "construcao", unit: "un", tags: "acabamento banheiro eletrica" },
    { name: "Sofá Retrátil e Reclinável 3 Lugares", category: "moveis_eletro", unit: "un", tags: "sala moveis estofado" },
    { name: "Guarda-Roupa Casal 6 Portas com Espelho", category: "moveis_eletro", unit: "un", tags: "quarto moveis" },
    { name: "Cama Box Casal + Colchão Molas Ensacadas", category: "moveis_eletro", unit: "un", tags: "quarto colchao moveis" },
    { name: "Mesa de Jantar 4 / 6 Cadeiras", category: "moveis_eletro", unit: "un", tags: "cozinha sala moveis" },
    { name: "Geladeira Frost Free Duplex 375L / 400L", category: "moveis_eletro", unit: "un", tags: "eletrodomesticos cozinha refrigerador" },
    { name: "Máquina de Lavar Roupas 12kg / 15kg", category: "moveis_eletro", unit: "un", tags: "eletrodomesticos lavanderia" },
    { name: "Fogão 4 / 5 Bocas Mesa de Vidro", category: "moveis_eletro", unit: "un", tags: "eletrodomesticos cozinha" },
    { name: "Fritadeira Elétrica Air Fryer 4L / 5L", category: "moveis_eletro", unit: "un", tags: "eletrodomesticos eletroportateis" },
    { name: 'Smart TV LED 43" / 50" 4K', category: "moveis_eletro", unit: "un", tags: "eletrodomesticos televisao sala" },
    { name: "Refeição Comercial / Prato do Dia", category: "restaurante", unit: "un", tags: "almoco jantar comida caseira" },
    { name: "Marmitex Executiva / Família", category: "restaurante", unit: "un", tags: "quentinha entrega almoco" },
    { name: "Buffet Livre / Por Quilo", category: "restaurante", unit: "kg", tags: "self service almoco" },
    { name: "Combo Cerveja Gelada + Gelo + Carvão", category: "conveniencia", unit: "un", tags: "conveniencia bar gelada" },
    { name: "Fardo Refrigerante / Energético Lata", category: "conveniencia", unit: "cx", tags: "conveniencia bebida gelada" },
    { name: "Pizza Grande Tradicional / Especial", category: "pizzaria", unit: "un", tags: "pizza jantar massa" },
    { name: "Broto / Esfiha / Borda Recheada", category: "pizzaria", unit: "un", tags: "pizza lanche noite" },
    { name: "Café Especial + Pão de Queijo / Torta", category: "cafeteria", unit: "un", tags: "cafe doce bolo lanche" },
    { name: "Torta / Bolo de Festa por Fatia ou Kg", category: "cafeteria", unit: "kg", tags: "confeitaria sobremesa doce" },
    { name: "Kit Ferramentas / Parafusadeira / Furadeira", category: "ferragens", unit: "un", tags: "ferramenta manutencao oficina" },
    { name: "Consulta / Avaliação / Limpeza Odontológica", category: "saude", unit: "serv", tags: "dentista clinica saude" },
    { name: "Mensalidade Academia / Treino / Suplemento", category: "fitness", unit: "serv", tags: "academia musculacao whey" },
    { name: "Óculos de Sol / Armação + Lentes", category: "otica", unit: "un", tags: "otica oculos grau sol" },
    { name: "Buquê de Flores / Arranjo / Vaso", category: "floricultura", unit: "un", tags: "flores presente planta" },
    { name: "Kit Festa / Decoração / Locação Evento", category: "festas", unit: "serv", tags: "festa evento aniversario" },
    { name: "Curso / Aula Preparatória / Autoescola", category: "educacao", unit: "serv", tags: "curso aula estudo" },
    { name: "Pacote / Excursão / Seguro Viagem", category: "viagens", unit: "serv", tags: "viagem passeio turismo" },
    { name: "Assessoria / Declaração / Consulta", category: "escritorios", unit: "serv", tags: "contador advogado escritorio" },
    { name: "Base / Batom / Kit Maquiagem", category: "maquiagem", unit: "un", tags: "maquiagem cosmeticos beleza rosto" },
    { name: "Skincare / Protetor Solar Facial", category: "maquiagem", unit: "un", tags: "pele beleza cosmeticos creme" },
    { name: "Semijoia / Colar / Brinco / Pulseira", category: "bijuterias_joias", unit: "un", tags: "bijuteria joia semijoia acessorio" },
    { name: "Aliança / Anel / Corrente em Prata ou Ouro", category: "bijuterias_joias", unit: "un", tags: "joia alianca anel presente" },
    { name: "Perfume Nacional / Importado 100ml", category: "perfumaria", unit: "un", tags: "perfume colonia fragrancia presente" },
    { name: "Roupa Infantil / Conjunto / Enxoval", category: "infantil", unit: "un", tags: "crianca bebe infantil moda" },
    { name: "Brinquedo Educativo / Boneca / Carrinho", category: "infantil", unit: "un", tags: "brinquedo crianca presente" },
    { name: "Peixe Fresco / Filé de Tilápia", category: "acougue_peixaria", unit: "kg", tags: "peixaria peixe tilapia acougue" },
    { name: "Bicicleta Aro 29 / Revisão Completa", category: "bicicletas", unit: "un", tags: "bike bicicleta oficina pedal" },
    { name: "Kit Limpeza / Sabão / Descartáveis Atacado", category: "limpeza", unit: "un", tags: "limpeza embalagem sacola atacado" },
    { name: "Banner / Convites / Impressão Digital", category: "grafica", unit: "serv", tags: "grafica foto impressao brinde" },
    { name: "Castanhas / Chás / Temperos a Granel", category: "naturais", unit: "kg", tags: "natural dieta cha vitamina" },
    { name: "Cópia de Chave / Reparo Elétrico ou Hidráulico", category: "manutencao", unit: "serv", tags: "chaveiro eletricista encanador manutencao" },
];

let citiesData = [...INITIAL_CITIES];
let storesData = [];
let activeCityId = "centenario";
let activeCategory = "todas";
let searchQuery = "";
let viewMode = "map";
let selectedStoreId = null;
let identifiedMerchantStoreId = null;
let unlockedStoreIds = new Set();
let pendingNewStoreAfterPin = null;
let adminAuthenticated = false;
let lastGeocodedQuery = "";

let map = null;
let markersLayer = null;
let pickerMap = null;
let pickerMarker = null;

function normalizePlanId(rawPlan) {
    const p = String(rawPlan || "free").toLowerCase().trim();
    if (p === "master_1" || p === "master1" || p === "master") return "master_1";
    if (p === "master_2" || p === "master2") return "master_2";
    if (p === "basico" || p === "básico" || p === "basic" || p === "featured") return "basico";
    return "free";
}

function getPlanConfig(rawPlan) {
    const id = normalizePlanId(rawPlan);
    return PLAN_CONFIG[id] || PLAN_CONFIG.free;
}

function isActivationPending(store) {
    if (!store) return false;
    const requestedPlan = normalizePlanId(store.requestedPlan || store.requested_plan);
    const activePlan = normalizePlanId(store.plan);
    return Boolean(
        store.pendingActivation ||
            store.pending_activation ||
            (requestedPlan !== "free" && requestedPlan !== activePlan)
    );
}

function getEffectivePlanForStore(store) {
    if (!store) return "free";
    if (isActivationPending(store)) return "free";
    return normalizePlanId(store.plan);
}

const PLAN_DESCRIPTIONS = {
    free: "<strong>Free: 1 oferta/dia - (por 90 dias):</strong> vitrine, pino simples no mapa e botão de WhatsApp.",
    master_1: "<strong>Master 1 (15 ofertas/dia • R$ 89,90 mensais):</strong> tudo do Master 2 + agendamento automático de ofertas e destaque máximo na vitrine.",
    master_2: "<strong>Master 2 (10 ofertas/dia • R$ 59,90 mensais):</strong> tudo do Básico + destaque dourado com estrela no mapa e prioridade no topo da lista.",
    basico: "<strong>Básico (05 ofertas/dia • R$ 39,90 mensais):</strong> Traçar Rota (GPS), WhatsApp e edição/exclusão de ofertas."
};

function updateSelectedPlanDescription() {
    const selectEl = document.getElementById("newStorePlan");
    const detailEl = document.getElementById("newStorePlanDetail");
    if (!selectEl || !detailEl) return;
    const key = normalizePlanId(selectEl.value || "free");
    detailEl.innerHTML = PLAN_DESCRIPTIONS[key] || PLAN_DESCRIPTIONS.free;
}

function ensurePlanOptionsOrdered(selectEl, includeEmpty = false) {
    if (!selectEl) return;
    const currentVal = normalizePlanId(selectEl.value || "free");
    const options = [
        ...(includeEmpty ? [`<option value="">Escolha seu Plano *</option>`] : []),
        `<option value="free">Free: 1 oferta/dia - (por 90 dias)</option>`,
        `<option value="master_1">Master 1 (15 ofertas/dia • R$ 89,90 mensais)</option>`,
        `<option value="master_2">Master 2 (10 ofertas/dia • R$ 59,90 mensais)</option>`,
        `<option value="basico">Básico (05 ofertas/dia • R$ 39,90 mensais)</option>`
    ];
    selectEl.innerHTML = options.join("");
    if (selectEl.querySelector(`option[value="${currentVal}"]`)) {
        selectEl.value = currentVal;
    }
    if (selectEl.id === "newStorePlan") {
        updateSelectedPlanDescription();
    }
}

function ensureDomSupportElements() {
    ensurePlanOptionsOrdered(document.getElementById("newStorePlan"), false);
    updateSelectedPlanDescription();

    const adminUnlockedBox = document.getElementById("adminUnlockedBox");
    const adminStoresList = document.getElementById("adminStoresList");
    if (adminUnlockedBox && adminStoresList && !document.getElementById("adminPendingActivationBox")) {
        const pendingWrap = document.createElement("div");
        pendingWrap.id = "adminPendingActivationBox";
        pendingWrap.className = "hidden rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 space-y-2.5";
        pendingWrap.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <div class="text-xs font-extrabold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                    <i class="fa-solid fa-bell text-amber-600"></i>
                    <span>Solicitações Pendentes</span>
                </div>
                <span id="adminPendingCountBadge" class="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[11px] font-extrabold">0</span>
            </div>
            <div id="adminPendingActivationList" class="space-y-2"></div>
        `;
        adminUnlockedBox.insertBefore(pendingWrap, adminStoresList.parentNode);
    }
}

function loadCacheFromStorage() {
    try {
        const savedCities = localStorage.getItem(STORAGE_CITIES_KEY);
        if (savedCities) {
            const parsedCities = JSON.parse(savedCities);
            if (Array.isArray(parsedCities) && parsedCities.length > 0) {
                citiesData = parsedCities;
                if (!citiesData.some((c) => c.id === activeCityId)) {
                    activeCityId = citiesData[0].id;
                }
            }
        }
    } catch (_) {}

    try {
        const savedStores = localStorage.getItem(STORAGE_STORES_KEY);
        if (savedStores) {
            const parsedStores = JSON.parse(savedStores);
            if (Array.isArray(parsedStores)) {
                storesData = parsedStores.map((s) => {
                    const plan = normalizePlanId(s.plan);
                    const requestedPlan = normalizePlanId(s.requestedPlan || s.requested_plan || plan);
                    const pendingActivation = Boolean(
                        s.pendingActivation || s.pending_activation || (requestedPlan !== "free" && requestedPlan !== plan)
                    );
                    const effPlan = pendingActivation ? "free" : plan;
                    return {
                        ...s,
                        plan,
                        requestedPlan,
                        pendingActivation,
                        planStartedAt: s.planStartedAt || s.plan_started_at || s.createdAt || null,
                        featured: getPlanConfig(effPlan).isPaid
                    };
                });
            }
        }
    } catch (_) {}
}

function saveCacheToStorage() {
    try {
        localStorage.setItem(STORAGE_CITIES_KEY, JSON.stringify(citiesData));
        localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(storesData));
    } catch (_) {}
}

let _lastVisibleOffersFingerprint = "";
let _liveOfferWatcherStarted = false;
let _lastSupabaseSyncMs = 0;

function computeVisibleOffersFingerprint() {
    const nowMs = Date.now();
    const parts = [];
    storesData.forEach((st) => {
        (st.offers || []).forEach((of) => {
            if (isOfferVisibleNow(of, nowMs)) {
                parts.push(`${st.id}:${of.id}:${of.price}:${of.updatedAt || ""}`);
            }
        });
    });
    parts.sort();
    return parts.join("|");
}

function refreshLiveOffersIfChanged(forceRefresh = false) {
    const currentFp = computeVisibleOffersFingerprint();
    if (!forceRefresh && currentFp === _lastVisibleOffersFingerprint) {
        return;
    }
    _lastVisibleOffersFingerprint = currentFp;
    updateAppUI();
}

async function silentSyncFromSupabase() {
    if (!supabaseClient || document.hidden) return;
    const now = Date.now();
    if (now - _lastSupabaseSyncMs < 120000) return;
    _lastSupabaseSyncMs = now;
    await loadAllFromSupabase();
    refreshLiveOffersIfChanged(false);
}

function startLiveOfferWatcher() {
    if (_liveOfferWatcherStarted) return;
    _liveOfferWatcherStarted = true;
    _lastVisibleOffersFingerprint = computeVisibleOffersFingerprint();

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            refreshLiveOffersIfChanged(false);
        }
    });
    window.addEventListener("focus", () => {
        refreshLiveOffersIfChanged(false);
    });
}

const STORAGE_DEVICE_ID_KEY = "ontabaratto_device_uuid_v1";
const STORAGE_INSTALL_SENT_KEY = "ontabaratto_install_logged_v1";
const STORAGE_DAILY_OPEN_KEY = "ontabaratto_daily_open_logged_v1";

function getOrCreateAppDeviceId() {
    try {
        let id = localStorage.getItem(STORAGE_DEVICE_ID_KEY);
        if (!id) {
            id = (typeof crypto !== "undefined" && crypto.randomUUID)
                ? crypto.randomUUID()
                : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
            localStorage.setItem(STORAGE_DEVICE_ID_KEY, id);
        }
        return id;
    } catch (_) {
        return `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
}

function isRunningStandalonePwa() {
    try {
        return Boolean(
            (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
            window.navigator.standalone === true
        );
    } catch (_) {
        return false;
    }
}

async function trackAppInstallEvent(source = "appinstalled") {
    if (!supabaseClient) return;
    try {
        if (localStorage.getItem(STORAGE_INSTALL_SENT_KEY) === "1") return;
        const deviceId = getOrCreateAppDeviceId();
        const { error } = await executarComLimiteTempo(
            supabaseClient.from("app_telemetry").insert([
                {
                    device_id: deviceId,
                    event_type: "install",
                    display_mode: isRunningStandalonePwa() ? "standalone" : source,
                    city_id: activeCityId || "centenario",
                    created_at: new Date().toISOString()
                }
            ]),
            { error: null }
        );
        if (!error) {
            localStorage.setItem(STORAGE_INSTALL_SENT_KEY, "1");
        }
    } catch (_) {}
}

async function trackDailyAppOpen() {
    if (!supabaseClient) return;
    try {
        const standalone = isRunningStandalonePwa();
        if (standalone && localStorage.getItem(STORAGE_INSTALL_SENT_KEY) !== "1") {
            await trackAppInstallEvent("standalone_open");
        }

        const todayKey = new Date().toISOString().slice(0, 10);
        if (localStorage.getItem(STORAGE_DAILY_OPEN_KEY) === todayKey) return;

        const deviceId = getOrCreateAppDeviceId();
        const { error } = await executarComLimiteTempo(
            supabaseClient.from("app_telemetry").insert([
                {
                    device_id: deviceId,
                    event_type: "open",
                    display_mode: standalone ? "standalone" : "browser",
                    city_id: activeCityId || "centenario",
                    created_at: new Date().toISOString()
                }
            ]),
            { error: null }
        );
        if (!error) {
            localStorage.setItem(STORAGE_DAILY_OPEN_KEY, todayKey);
        }
    } catch (_) {}
}

async function loadAdminTelemetryStats() {
    const installEl = document.getElementById("adminInstallCountValue");
    const active7dEl = document.getElementById("adminActiveDevices7dValue");
    const todayEl = document.getElementById("adminTodayOpensValue");
    const statusEl = document.getElementById("adminTelemetryStatusText");

    if (!supabaseClient) {
        if (statusEl) statusEl.textContent = "Sem conexão com o Supabase.";
        return;
    }

    if (statusEl) statusEl.textContent = "Atualizando contadores...";

    try {
        const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayStartIso = todayStart.toISOString();

        const [installRes, recentOpensRes] = await executarComLimiteTempo(
            Promise.all([
                supabaseClient
                    .from("app_telemetry")
                    .select("device_id")
                    .eq("event_type", "install"),
                supabaseClient
                    .from("app_telemetry")
                    .select("device_id, created_at")
                    .eq("event_type", "open")
                    .gte("created_at", sevenDaysAgoIso)
            ]),
            [null, null]
        );

        if (!installRes || !recentOpensRes || installRes.error || recentOpensRes.error) {
            const errMsg = ((installRes && installRes.error) || (recentOpensRes && recentOpensRes.error) || {}).message || "Tempo esgotado ou indisponível.";
            if (statusEl) {
                statusEl.textContent = /app_telemetry/i.test(errMsg)
                    ? "Crie a tabela app_telemetry no Supabase para ativar a contagem."
                    : `Aviso: ${errMsg}`;
            }
            return;
        }

        const uniqueInstalls = new Set((installRes.data || []).map((r) => r.device_id).filter(Boolean));
        const recentRows = recentOpensRes.data || [];
        const unique7d = new Set(recentRows.map((r) => r.device_id).filter(Boolean));
        const uniqueToday = new Set(
            recentRows
                .filter((r) => r.created_at && r.created_at >= todayStartIso)
                .map((r) => r.device_id)
                .filter(Boolean)
        );

        if (installEl) installEl.textContent = String(uniqueInstalls.size);
        if (active7dEl) active7dEl.textContent = String(unique7d.size);
        if (todayEl) todayEl.textContent = String(uniqueToday.size);
        if (statusEl) {
            statusEl.textContent = `Atualizado às ${formatDateTimePtBR(new Date().toISOString())} • Dispositivos únicos.`;
        }
    } catch (err) {
        if (statusEl) statusEl.textContent = "Não foi possível carregar os contadores agora.";
    }
}

window.onload = async function () {
    ensureDomSupportElements();
    loadCacheFromStorage();
    initMap();
    populateCategorySelectModal();
    renderCityTabs();
    renderTopCategoryBar();
    renderDrawerCategories();
    populateCitySelects(activeCityId);
    setupSearchListener();
    setupAutocompleteOutsideClick();
    updateAppUI();
    await loadAllFromSupabase();
    _lastSupabaseSyncMs = Date.now();
    startLiveOfferWatcher();
    trackDailyAppOpen();
};

async function loadAllFromSupabase() {
    if (!supabaseClient) {
        return;
    }

    try {
        try {
            const cityRes = await executarComLimiteTempo(
                supabaseClient.from("cities").select("*").order("sort_order", { ascending: true }),
                null
            );
            const cityRows = cityRes && cityRes.data;

            if (Array.isArray(cityRows) && cityRows.length > 0) {
                const merged = [...INITIAL_CITIES];
                cityRows.forEach((c) => {
                    if (!merged.some((m) => m.id === c.id)) {
                        merged.push({
                            id: c.id,
                            name: c.name,
                            lat: Number(c.lat),
                            lng: Number(c.lng),
                            zoom: Number(c.zoom) || 15
                        });
                    }
                });
                citiesData = merged;
                if (!citiesData.some((c) => c.id === activeCityId)) {
                    activeCityId = citiesData[0].id;
                }
                populateCitySelects(activeCityId);
            }
        } catch (_) {}

        const resPair = await executarComLimiteTempo(
            Promise.all([
                supabaseClient.from("stores").select("*").order("created_at", { ascending: false }),
                supabaseClient.from("offers").select("*")
            ]),
            null
        );

        if (!resPair) {
            console.warn("Sincronização inicial com Supabase atingiu o limite de 3s; mantendo cache local.");
            return;
        }

        const [sRes, oRes] = resPair;

        if (sRes.error) {
            console.error("Erro ao carregar stores do Supabase:", sRes.error);
            showToast(`Erro ao carregar lojas: ${sRes.error.message}`);
            return;
        }

        const validCityIds = new Set(citiesData.map((c) => c.id));
        const offerRows = Array.isArray(oRes.data) ? oRes.data : [];

        storesData = (sRes.data || [])
            .filter((s) => !s.city_id || validCityIds.has(s.city_id))
            .map((s) => {
                const storeOffers = offerRows
                    .filter((o) => String(o.store_id) === String(s.id))
                    .map((o) => ({
                        id: o.id,
                        category: (o.category || "mercearia").toLowerCase(),
                        product: o.product_name,
                        shortName: String(o.product_name || "").split(" ").slice(0, 2).join(" "),
                        oldPrice: o.old_price !== null && o.old_price !== undefined ? Number(o.old_price) : null,
                        price: Number(o.price),
                        unit: o.unit || "un",
                        validity: "Oferta ativa",
                        featured: Boolean(o.is_featured),
                        createdAt: o.created_at || new Date().toISOString(),
                        updatedAt: o.updated_at || null,
                        startsAt: o.starts_at || o.created_at || null,
                        expiresAt: o.expires_at || null
                    }));

                const plan = normalizePlanId(s.plan);
                const requestedPlan = normalizePlanId(s.requested_plan || s.requestedPlan || plan);
                const pendingActivation = Boolean(
                    s.pending_activation || s.pendingActivation || (requestedPlan !== "free" && requestedPlan !== plan)
                );
                const effPlan = pendingActivation ? "free" : plan;

                return {
                    id: s.id,
                    cityId: s.city_id || "centenario",
                    name: s.name,
                    ownerName: s.owner_name || "",
                    document: s.document || "",
                    storePin: String(s.store_pin || ""),
                    address: s.address || "",
                    lat: Number(s.lat),
                    lng: Number(s.lng),
                    plan,
                    requestedPlan,
                    pendingActivation,
                    planStartedAt: s.plan_started_at || s.created_at || new Date().toISOString(),
                    featured: getPlanConfig(effPlan).canHighlight,
                    whatsapp: s.whatsapp || "",
                    distance: "",
                    createdAt: s.created_at || new Date().toISOString(),
                    offers: storeOffers
                };
            });

        saveCacheToStorage();
        updateAppUI();
        if (adminAuthenticated) {
            renderAdminStoresList();
        }
    } catch (err) {
        console.error("Falha inesperada na sincronização com Supabase:", err);
    }
}

async function resetDemoData() {
    localStorage.removeItem(STORAGE_STORES_KEY);
    localStorage.removeItem(STORAGE_CITIES_KEY);
    localStorage.removeItem("radar_ofertas_stores_v7");
    localStorage.removeItem("radar_ofertas_cities_v7");
    citiesData = [...INITIAL_CITIES];
    storesData = [];
    activeCityId = "centenario";
    identifiedMerchantStoreId = null;
    unlockedStoreIds.clear();
    populateCitySelects(activeCityId);
    updateAppUI();
    await loadAllFromSupabase();
    showToast("Dados recarregados do Supabase!");
}

function formatDateTimePtBR(isoString) {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm} às ${hh}:${min}`;
}

function formatOfferAuditText(offer) {
    const pub = formatDateTimePtBR(offer.createdAt);
    const upd = offer.updatedAt ? formatDateTimePtBR(offer.updatedAt) : "";
    if (pub && upd && upd !== pub) {
        return `Publicada em ${pub} • Preço alterado em ${upd}`;
    }
    if (pub) {
        return `Publicada em ${pub}`;
    }
    return "";
}

function formatOfferScheduleBadge(offer) {
    if (!offer) return "";
    const startLabel = offer.startsAt ? formatDateTimePtBR(offer.startsAt) : "";
    const endLabel = offer.expiresAt ? formatDateTimePtBR(offer.expiresAt) : "";
    const createdLabel = offer.createdAt ? formatDateTimePtBR(offer.createdAt) : "";
    const hasCustomStart = Boolean(startLabel && createdLabel && startLabel !== createdLabel);

    if (hasCustomStart && endLabel) {
        return `Programada: ${startLabel} até ${endLabel}`;
    }
    if (endLabel) {
        return `Válida até ${endLabel}`;
    }
    return offer.validity || "Oferta ativa";
}

function maskDocumentForDisplay(doc) {
    const d = formatDocumentInput(doc);
    if (d.length === 11) {
        return `${d.slice(0, 3)}.***.***-${d.slice(-2)}`;
    }
    if (d.length === 14) {
        return `${d.slice(0, 2)}.***.***/${d.slice(8, 12)}-${d.slice(-2)}`;
    }
    return "";
}

function formatBRL(value) {
    return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function normalizeComparableName(name) {
    return String(name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function formatDocumentInput(raw) {
    return String(raw || "").replace(/\D/g, "");
}

function isValidCpfDigits(cpf) {
    if (!/^\d{11}$/.test(cpf)) return false;
    if (/^(\d)\1{10}$/.test(cpf)) return false;

    let sum = 0;
    for (let i = 0; i < 9; i++) {
        sum += parseInt(cpf.charAt(i), 10) * (10 - i);
    }
    let rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(cpf.charAt(9), 10)) return false;

    sum = 0;
    for (let i = 0; i < 10; i++) {
        sum += parseInt(cpf.charAt(i), 10) * (11 - i);
    }
    rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    return rev === parseInt(cpf.charAt(10), 10);
}

function isValidCnpjDigits(cnpj) {
    if (!/^\d{14}$/.test(cnpj)) return false;
    if (/^(\d)\1{13}$/.test(cnpj)) return false;

    const calc = (base, weights) => {
        let sum = 0;
        for (let i = 0; i < weights.length; i++) {
            sum += parseInt(base.charAt(i), 10) * weights[i];
        }
        const mod = sum % 11;
        return mod < 2 ? 0 : 11 - mod;
    };

    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    const d1 = calc(cnpj.slice(0, 12), w1);
    if (d1 !== parseInt(cnpj.charAt(12), 10)) return false;

    const d2 = calc(cnpj.slice(0, 13), w2);
    return d2 === parseInt(cnpj.charAt(13), 10);
}

function isValidCpfOrCnpjDigits(digits) {
    if (digits.length === 11) return isValidCpfDigits(digits);
    if (digits.length === 14) return isValidCnpjDigits(digits);
    return false;
}

function generateFourDigitPin() {
    return String(Math.floor(1000 + Math.random() * 9000));
}

function buildWhatsappPinUrl(phoneDigits, storeName, pin) {
    const cleanPhone = String(phoneDigits || "").replace(/\D/g, "");
    const targetPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;
    const text = encodeURIComponent(
        `🔐 *OnTáBaratto* — PIN de acesso da loja *${storeName}*:\n\nPIN: *${pin}*\n\nUse este PIN para publicar ofertas, alterar preços ou excluir ofertas da sua loja com segurança.`
    );
    return `https://wa.me/${targetPhone}?text=${text}`;
}

function buildActivationRequestWhatsappUrl(store, planOverride = null) {
    const reqPlan = getPlanConfig(planOverride || store.requestedPlan || store.plan);
    const maskedDoc = maskDocumentForDisplay(store.document);
    const text = encodeURIComponent(
        `Olá! Cadastrei a loja *${store.name}* no *OnTáBaratto* e solicito a ativação do plano *${reqPlan.shortLabel}*.\n` +
            `• PIN da loja: *${store.storePin}*\n` +
            (maskedDoc ? `• Doc: ${maskedDoc}\n` : "") +
            `Vou encaminhar o comprovante de pagamento em seguida.`
    );
    return `https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`;
}

function requestMasterPlanFromSupport(planId) {
    const cfg = getPlanConfig(planId);
    const store =
        storesData.find((s) => String(s.id) === String(identifiedMerchantStoreId)) ||
        storesData.find((s) => unlockedStoreIds.has(String(s.id))) ||
        null;

    if (store) {
        const text = encodeURIComponent(
            `Olá! Tenho interesse em ativar o *${cfg.shortLabel}* para a loja *${store.name}* no *OnTáBaratto* (PIN: *${store.storePin}*).`
        );
        window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`, "_blank", "noopener,noreferrer");
        return;
    }

    const text = encodeURIComponent(
        `Olá Sistema Terra! Gostaria de solicitar a ativação do *${cfg.shortLabel}* no aplicativo *OnTáBaratto*.`
    );
    window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`, "_blank", "noopener,noreferrer");
}

function buildAdminStoreWhatsappUrl(store) {
    const cleanPhone = String(store.whatsapp || "").replace(/\D/g, "");
    const targetPhone = cleanPhone ? (cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`) : SUPPORT_WHATSAPP;
    const reqPlan = getPlanConfig(store.requestedPlan || store.plan);
    const text = encodeURIComponent(
        `Olá *${store.name}*! Sobre sua solicitação do plano *${reqPlan.shortLabel}* no *OnTáBaratto* (PIN: *${store.storePin}*).`
    );
    return `https://wa.me/${targetPhone}?text=${text}`;
}

function findDuplicateStore(name, docDigits, cityId) {
    const normName = normalizeComparableName(name);
    return storesData.find((st) => {
        const sameDoc = st.document && formatDocumentInput(st.document) === docDigits;
        const sameName = normName && normalizeComparableName(st.name) === normName && st.cityId === cityId;
        return sameDoc || sameName;
    });
}

function isStoreHighlighted(store, mainOffer) {
    const plan = getEffectivePlanForStore(store);
    const cfg = getPlanConfig(plan);
    if (!cfg.canHighlight) return false;
    return Boolean(store.featured || (mainOffer && mainOffer.featured) || plan === "master_1" || plan === "master_2");
}

function attachOsmTiles(targetMap) {
    const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19
    });
    osm.on("tileerror", () => {
        if (!targetMap._osmAlt) {
            targetMap._osmAlt = true;
            try {
                L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
                    attribution: "© OpenStreetMap DE",
                    maxZoom: 18
                }).addTo(targetMap);
            } catch (_) {}
        }
    });
    osm.addTo(targetMap);
}

function initMap() {
    if (typeof L === "undefined") {
        console.error("Leaflet (L) não carregou.");
        return;
    }
    const mapContainer = document.getElementById("map");
    if (!mapContainer) return;

    const defaultCity = citiesData.find((c) => c.id === activeCityId) || citiesData[0];
    map = L.map("map", {
        zoomControl: false,
        attributionControl: true
    }).setView([defaultCity.lat, defaultCity.lng], defaultCity.zoom || 15);

    attachOsmTiles(map);
    markersLayer = L.layerGroup().addTo(map);

    map.on("click", () => {
        closeFloatingCascadePopover();
        closeBottomSheet();
    });

    setTimeout(() => {
        if (map) map.invalidateSize();
    }, 200);
}

function ensureStoreUnlockedWithPin(store, actionLabel = "gerenciar ofertas") {
    if (!store) return false;
    if (!store.storePin) {
        return true;
    }
    if (unlockedStoreIds.has(String(store.id))) {
        return true;
    }
    const typedPin = window.prompt(`Digite o PIN de 4 dígitos da loja "${store.name}" para ${actionLabel}:`);
    if (typedPin === null) return false;
    if (String(typedPin).trim() !== String(store.storePin).trim()) {
        showToast("PIN incorreto para esta loja.");
        return false;
    }
    unlockedStoreIds.add(String(store.id));
    showToast(`Acesso liberado para ${store.name}.`);
    return true;
}

async function identifyMerchantStoreByDoc() {
    const rawInput = document.getElementById("merchantDocLookupInput").value;
    const pinInput = document.getElementById("merchantPinLookupInput").value.trim();
    const docDigits = formatDocumentInput(rawInput);

    if (!isValidCpfOrCnpjDigits(docDigits)) {
        showToast("Informe um CPF ou CNPJ válido.");
        return;
    }

    let foundStore = storesData.find((st) => formatDocumentInput(st.document) === docDigits);

    if (!foundStore && supabaseClient) {
        const btn = document.getElementById("identifyStoreBtn");
        btn.disabled = true;
        btn.textContent = "Buscando...";
        try {
            const res = await executarComLimiteTempo(
                supabaseClient.from("stores").select("*").eq("document", docDigits).maybeSingle(),
                null
            );
            const data = res && res.data;
            const error = res && res.error;

            if (!error && data && data.id) {
                const plan = normalizePlanId(data.plan);
                const requestedPlan = normalizePlanId(data.requested_plan || data.requestedPlan || plan);
                const pendingActivation = Boolean(
                    data.pending_activation || data.pendingActivation || (requestedPlan !== "free" && requestedPlan !== plan)
                );
                const effPlan = pendingActivation ? "free" : plan;
                foundStore = {
                    id: data.id,
                    cityId: data.city_id || activeCityId,
                    name: data.name,
                    ownerName: data.owner_name || "",
                    document: data.document || docDigits,
                    storePin: String(data.store_pin || ""),
                    address: data.address || "",
                    lat: Number(data.lat),
                    lng: Number(data.lng),
                    plan,
                    requestedPlan,
                    pendingActivation,
                    planStartedAt: data.plan_started_at || data.created_at || new Date().toISOString(),
                    featured: getPlanConfig(effPlan).canHighlight,
                    whatsapp: data.whatsapp || "",
                    distance: "",
                    createdAt: data.created_at || new Date().toISOString(),
                    offers: []
                };
                storesData.unshift(foundStore);
                saveCacheToStorage();
            }
        } catch (err) {
            console.warn("Busca de loja por documento:", err);
        } finally {
            btn.disabled = false;
            btn.textContent = "Entrar";
        }
    }

    if (!foundStore) {
        showToast("Nenhuma loja encontrada com este CPF/CNPJ. Cadastre na aba ao lado.");
        return;
    }

    if (foundStore.storePin && pinInput !== String(foundStore.storePin).trim()) {
        showToast("Informe o PIN correto da loja para entrar.");
        return;
    }

    unlockedStoreIds.add(String(foundStore.id));
    setIdentifiedMerchantStore(foundStore);
    showToast(`Loja autenticada: ${foundStore.name}`);
}

function buildPinRecoveryWhatsappUrl(store) {
    const cleanPhone = String(store.whatsapp || "").replace(/\D/g, "");
    const targetPhone = cleanPhone ? (cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`) : SUPPORT_WHATSAPP;
    const text = encodeURIComponent(
        `🔐 *OnTáBaratto* — Recuperação de PIN da loja *${store.name}*:\n\nSeu PIN de acesso é: *${store.storePin || "não cadastrado"}*\n\nUse este PIN para publicar ou gerenciar ofertas.`
    );
    return `https://wa.me/${targetPhone}?text=${text}`;
}

async function recoverStorePinByDoc() {
    const rawInput = document.getElementById("merchantDocLookupInput").value;
    const docDigits = formatDocumentInput(rawInput);
    const boxEl = document.getElementById("pinRecoveryResultBox");

    if (!isValidCpfOrCnpjDigits(docDigits)) {
        showToast("Digite o CPF ou CNPJ da loja e clique em 'Esqueci meu PIN'.");
        if (boxEl) {
            boxEl.classList.remove("hidden");
            boxEl.innerHTML = `<div class="text-amber-800 font-semibold">Digite primeiro um <strong>CPF ou CNPJ válido</strong> no campo ao lado e clique em <strong>Esqueci meu PIN</strong>.</div>`;
        }
        return;
    }

    let foundStore = storesData.find((st) => formatDocumentInput(st.document) === docDigits);

    if (!foundStore && supabaseClient) {
        const btn = document.getElementById("forgotStorePinBtn");
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-[11px]"></i> <span>Buscando...</span>';
        }
        try {
            const res = await executarComLimiteTempo(
                supabaseClient.from("stores").select("*").eq("document", docDigits).maybeSingle(),
                null
            );
            const data = res && res.data;
            const error = res && res.error;
            if (!error && data && data.id) {
                const plan = normalizePlanId(data.plan);
                const requestedPlan = normalizePlanId(data.requested_plan || data.requestedPlan || plan);
                const pendingActivation = Boolean(
                    data.pending_activation || data.pendingActivation || (requestedPlan !== "free" && requestedPlan !== plan)
                );
                const effPlan = pendingActivation ? "free" : plan;
                foundStore = {
                    id: data.id,
                    cityId: data.city_id || activeCityId,
                    name: data.name,
                    ownerName: data.owner_name || "",
                    document: data.document || docDigits,
                    storePin: String(data.store_pin || ""),
                    address: data.address || "",
                    lat: Number(data.lat),
                    lng: Number(data.lng),
                    plan,
                    requestedPlan,
                    pendingActivation,
                    featured: getPlanConfig(effPlan).canHighlight,
                    whatsapp: data.whatsapp || "",
                    distance: "",
                    createdAt: data.created_at || new Date().toISOString(),
                    offers: []
                };
                storesData.unshift(foundStore);
                saveCacheToStorage();
            }
        } catch (err) {
            console.warn("Erro ao recuperar PIN:", err);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-key text-[11px]"></i> <span>Esqueci meu PIN</span>';
            }
        }
    }

    if (!foundStore) {
        showToast("CPF/CNPJ não encontrado no cadastro.");
        if (boxEl) {
            boxEl.classList.remove("hidden");
            boxEl.innerHTML = `<div class="text-red-700 font-semibold">Nenhuma loja encontrada para este CPF/CNPJ. Verifique o número ou cadastre a loja na aba <strong>2. Cadastrar Loja</strong>.</div>`;
        }
        return;
    }

    const pinCode = String(foundStore.storePin || "").trim();
    const waUrl = buildPinRecoveryWhatsappUrl(foundStore);
    const supportUrl = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
        `Olá! Preciso recuperar o PIN da loja *${foundStore.name}* (CPF/CNPJ: ${maskDocumentForDisplay(foundStore.document) || docDigits}) no *OnTáBaratto*.`
    )}`;

    if (pinCode) {
        const pinInputEl = document.getElementById("merchantPinLookupInput");
        if (pinInputEl) pinInputEl.value = pinCode;
        if (boxEl) {
            boxEl.classList.remove("hidden");
            boxEl.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div>
                        <div class="font-extrabold text-gray-900">${foundStore.name}</div>
                        <div class="text-[11px] text-gray-600">PIN recuperado e preenchido ao lado: <strong class="text-emerald-700 text-sm">${pinCode}</strong></div>
                    </div>
                    <button type="button" onclick="identifyMerchantStoreByDoc()" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shrink-0">
                        Entrar agora
                    </button>
                </div>
                <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="w-full py-2 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition">
                    <i class="fa-brands fa-whatsapp"></i>
                    <span>Enviar PIN para o WhatsApp da loja</span>
                </a>
            `;
        }
        showToast(`PIN recuperado para ${foundStore.name}: ${pinCode}`);
    } else {
        if (boxEl) {
            boxEl.classList.remove("hidden");
            boxEl.innerHTML = `
                <div class="text-amber-900 font-semibold">Esta loja (${foundStore.name}) ainda não tem PIN registrado. Peça ajuda ao suporte pelo WhatsApp:</div>
                <a href="${supportUrl}" target="_blank" rel="noopener noreferrer" class="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition">
                    <i class="fa-brands fa-whatsapp"></i>
                    <span>Solicitar PIN ao Suporte</span>
                </a>
            `;
        }
        showToast("PIN não encontrado. Fale com o suporte no WhatsApp.");
    }
}

function setIdentifiedMerchantStore(store) {
    identifiedMerchantStoreId = store.id;
    document.getElementById("identifiedStoreId").value = store.id;

    const cityObj = citiesData.find((c) => c.id === store.cityId);
    const maskedDoc = maskDocumentForDisplay(store.document);
    const pending = isActivationPending(store);
    const cfg = getPlanConfig(getEffectivePlanForStore(store));
    const reqCfg = getPlanConfig(store.requestedPlan || store.plan);
    const planText = pending ? `Free (Aguardando ${reqCfg.shortLabel})` : cfg.shortLabel;

    document.getElementById("identifiedStoreNameDisplay").textContent = store.name;
    document.getElementById("identifiedStoreMetaDisplay").textContent =
        `${cityObj ? cityObj.name : ""} • ${planText}${maskedDoc ? ` • Doc: ${maskedDoc}` : ""}`;

    document.getElementById("merchantVerifyBox").classList.add("hidden");
    document.getElementById("identifiedStoreCard").classList.remove("hidden");

    updateStoreLimitBanner();
}

function clearIdentifiedMerchant() {
    identifiedMerchantStoreId = null;
    document.getElementById("identifiedStoreId").value = "";
    document.getElementById("merchantDocLookupInput").value = "";
    document.getElementById("merchantPinLookupInput").value = "";
    document.getElementById("identifiedStoreCard").classList.add("hidden");
    document.getElementById("merchantVerifyBox").classList.remove("hidden");
    updateStoreLimitBanner();
}

function hasPaidPlan(store) {
    return getPlanConfig(getEffectivePlanForStore(store)).isPaid;
}

function getTrialRemainingDays(store) {
    const created = new Date(store.createdAt || Date.now()).getTime();
    const elapsedDays = Math.floor((Date.now() - created) / (24 * 3600 * 1000));
    return Math.max(0, FREE_TRIAL_DAYS - elapsedDays);
}

function countOffersPublishedToday(store) {
    const todayKey = new Date().toISOString().slice(0, 10);
    return (store.offers || []).filter((o) => {
        const d = (o.createdAt || "").slice(0, 10);
        return d === todayKey;
    }).length;
}

function evaluateOfferQuota(store) {
    if (!store || !unlockedStoreIds.has(String(store.id))) {
        return {
            allowed: false,
            pendingVerify: true,
            message: "Informe o CPF/CNPJ e o PIN da sua loja acima para liberar a publicação."
        };
    }

    const effectivePlan = getEffectivePlanForStore(store);
    const cfg = getPlanConfig(effectivePlan);
    const pending = isActivationPending(store);
    const reqCfg = getPlanConfig(store.requestedPlan || store.plan);

    if (cfg.isPaid) {
        const cycle = getPaidCycleInfo(store);
        const activeCount = (store.offers || []).length;
        const maxOffers = cfg.maxActiveOffers;
        if (cycle.isExpired) {
            return {
                allowed: false,
                pendingVerify: false,
                expiredPaid: true,
                message: `Seu plano ${cfg.shortLabel} completou 30 dias e expirou. Novas publicações e destaques estão pausados até confirmar a renovação.`
            };
        }
        if (activeCount >= maxOffers) {
            return {
                allowed: false,
                pendingVerify: false,
                expiredPaid: false,
                message: `Limite do plano ${cfg.shortLabel} atingido (${activeCount}/${maxOffers} ofertas ativas • ${cycle.remainingDays}d do ciclo).`
            };
        }
        const nearNote = cycle.isNearExpiry
            ? ` • ⚠️ Vence em ${cycle.remainingDays}d (solicite a renovação).`
            : ` • Ciclo de 30d: ${cycle.remainingDays}d restantes.`;
        return {
            allowed: true,
            pendingVerify: false,
            expiredPaid: false,
            nearExpiryPaid: cycle.isNearExpiry,
            message: `${cfg.shortLabel}: ${activeCount}/${maxOffers} ofertas ativas${nearNote}`
        };
    }

    if (pending) {
        return {
            allowed: false,
            pendingVerify: false,
            message: `Ativação pendente para o plano ${reqCfg.shortLabel}. Faça o Pix, envie o comprovante no WhatsApp e aguarde a ativação pela gestão.`
        };
    }

    const remainingDays = getTrialRemainingDays(store);
    if (remainingDays <= 0) {
        return {
            allowed: false,
            pendingVerify: false,
            message: `Prazo Free de ${FREE_TRIAL_DAYS} dias encerrado. Solicite a ativação de um plano pago.`
        };
    }

    const todayCount = countOffersPublishedToday(store);
    if (todayCount >= FREE_DAILY_OFFER_LIMIT) {
        return {
            allowed: false,
            pendingVerify: false,
            message: `Free (${remainingDays}d restantes): limite de ${FREE_DAILY_OFFER_LIMIT} oferta/dia atingido hoje.`
        };
    }

    return {
        allowed: true,
        pendingVerify: false,
        message: `Free (${remainingDays}d restantes): ${todayCount}/${FREE_DAILY_OFFER_LIMIT} oferta hoje.`
    };
}

function updateStoreLimitBanner() {
    const storeId = document.getElementById("identifiedStoreId").value;
    const store = storesData.find((s) => String(s.id) === String(storeId));
    const info = evaluateOfferQuota(store);
    const banner = document.getElementById("storePlanLimitBanner");
    const textEl = document.getElementById("storeLimitText");
    const submitBtn = document.getElementById("publishOfferSubmitBtn");
    const freeNoticeEl = document.getElementById("freePlanNoEditNotice");
    const pendingWaBtn = document.getElementById("pendingActivationWhatsappBtn");

    textEl.textContent = info.message;

    if (pendingWaBtn) {
        const spanEl = pendingWaBtn.querySelector("span");
        if (store && isActivationPending(store)) {
            pendingWaBtn.href = buildActivationRequestWhatsappUrl(store);
            if (spanEl) spanEl.textContent = "Solicitar ativação no WhatsApp";
            pendingWaBtn.classList.remove("hidden");
            pendingWaBtn.classList.add("flex");
        } else if (store && info.expiredPaid) {
            pendingWaBtn.href = buildRenewalRequestWhatsappUrl(store);
            if (spanEl) spanEl.textContent = "Renovar plano no WhatsApp";
            pendingWaBtn.classList.remove("hidden");
            pendingWaBtn.classList.add("flex");
        } else {
            pendingWaBtn.classList.add("hidden");
            pendingWaBtn.classList.remove("flex");
        }
    }

    const showFreeNotice = Boolean(store && !hasPaidPlan(store));
    freeNoticeEl.classList.toggle("hidden", !showFreeNotice);

    const featCheckbox = document.getElementById("formFeatured");
    const featLabel = document.getElementById("formFeaturedLabel");
    if (featCheckbox) {
        const allowHighlight = Boolean(store && canStoreUseHighlight(store));
        featCheckbox.disabled = !allowHighlight;
        if (!allowHighlight) featCheckbox.checked = false;
        if (featLabel) {
            featLabel.classList.toggle("opacity-50", !allowHighlight);
            featLabel.title = allowHighlight
                ? "Destacar oferta no mapa e no topo da lista"
                : "Exclusivo dos planos Master 1 e Master 2";
        }
    }

    const schedSelect = document.getElementById("formScheduleMode");
    const schedHelper = document.getElementById("scheduleHelperText");
    if (schedSelect) {
        const allowSchedule = Boolean(store && canStoreUseSchedule(store));
        const schedOpt = schedSelect.querySelector('option[value="scheduled"]');
        if (schedOpt) {
            schedOpt.disabled = !allowSchedule;
            schedOpt.textContent = allowSchedule
                ? "Agendar início e término"
                : "Agendar início e término (Exclusivo Master 1)";
        }
        if (!allowSchedule && schedSelect.value === "scheduled") {
            schedSelect.value = "now";
            toggleScheduleCustomInputs();
        }
        if (!allowSchedule && schedHelper) {
            schedHelper.textContent = "Publicação imediata (72h padrão). O agendamento programado é exclusivo do plano Master 1.";
        }
    }

    if (info.pendingVerify) {
        banner.className = "rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 space-y-2";
        submitBtn.disabled = true;
        submitBtn.classList.add("opacity-50", "cursor-not-allowed");
    } else if (info.allowed) {
        banner.className = "rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-950 space-y-2";
        submitBtn.disabled = false;
        submitBtn.classList.remove("opacity-50", "cursor-not-allowed");
    } else {
        banner.className = "rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 font-semibold space-y-2";
        submitBtn.disabled = true;
        submitBtn.classList.add("opacity-50", "cursor-not-allowed");
    }
}

async function editPaidOfferPrice(storeId, offerId) {
    const store = storesData.find((s) => String(s.id) === String(storeId));
    if (!store || !hasPaidPlan(store)) {
        showToast("Alterar preço é exclusivo dos planos pagos ativos.");
        return;
    }
    if (!ensureStoreUnlockedWithPin(store, "alterar o preço")) return;

    const offer = (store.offers || []).find((o) => String(o.id) === String(offerId));
    if (!offer) return;

    const currentFormatted = Number(offer.price).toFixed(2).replace(".", ",");
    const rawInput = window.prompt(`Novo preço para "${offer.product}" (ex: 24,90):`, currentFormatted);
    if (rawInput === null) return;

    const parsed = parseFloat(String(rawInput).replace(",", ".").replace(/[^\d.]/g, ""));
    if (isNaN(parsed) || parsed <= 0) {
        showToast("Informe um valor válido maior que zero.");
        return;
    }

    const newPrice = Number(parsed.toFixed(2));
    if (newPrice === Number(offer.price)) {
        showToast("O preço informado é igual ao atual.");
        return;
    }

    const nextOldPrice =
        newPrice < offer.price
            ? offer.oldPrice || offer.price
            : offer.oldPrice && newPrice >= offer.oldPrice
            ? null
            : offer.oldPrice;

    const updatedAt = new Date().toISOString();

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para atualizar o preço.");
        return;
    }

    const { error } = await supabaseClient
        .from("offers")
        .update({
            price: newPrice,
            old_price: nextOldPrice,
            updated_at: updatedAt
        })
        .eq("id", offer.id);

    if (error) {
        console.error("Supabase offer price update error:", error);
        showToast(`Erro ao atualizar preço: ${error.message}`);
        return;
    }

    offer.oldPrice = nextOldPrice;
    offer.price = newPrice;
    offer.updatedAt = updatedAt;
    saveCacheToStorage();

    updateAppUI();
    if (!document.getElementById("storeBottomSheet").classList.contains("closed")) {
        openStoreBottomSheet(store.id);
    }
    showToast(`Preço atualizado às ${formatDateTimePtBR(updatedAt)}!`);
}

async function deletePaidOffer(storeId, offerId) {
    const store = storesData.find((s) => String(s.id) === String(storeId));
    if (!store || !hasPaidPlan(store)) {
        showToast("Excluir oferta é exclusivo dos planos pagos ativos.");
        return;
    }
    if (!ensureStoreUnlockedWithPin(store, "excluir esta oferta")) return;

    const offer = (store.offers || []).find((o) => String(o.id) === String(offerId));
    if (!offer) return;

    const confirmed = window.confirm(`Excluir a oferta "${offer.product}" de ${store.name}?`);
    if (!confirmed) return;

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para excluir a oferta.");
        return;
    }

    const { error } = await supabaseClient.from("offers").delete().eq("id", offer.id);
    if (error) {
        console.error("Supabase offer delete error:", error);
        showToast(`Erro ao excluir oferta: ${error.message}`);
        return;
    }

    store.offers = (store.offers || []).filter((o) => String(o.id) !== String(offerId));
    saveCacheToStorage();

    updateAppUI();
    const remaining = getFilteredStores().find((s) => String(s.id) === String(store.id));
    if (remaining && remaining.filteredOffers && remaining.filteredOffers.length > 0) {
        openStoreBottomSheet(store.id);
    } else {
        closeBottomSheet();
    }
    showToast("Oferta removida!");
}

function renderCityTabs() {
    const container = document.getElementById("cityTabsContainer");
    const listSection = document.getElementById("listViewSection");
    const activeCity = citiesData.find((c) => c.id === activeCityId) || citiesData[0];

    document.getElementById("headerSubtitle").textContent = `Onde tá barato • ${activeCity.name}`;
    document.title = `OnTáBaratto — Onde tá barato • ${activeCity.name}`;

    if (citiesData.length <= 1) {
        container.classList.add("hidden");
        container.classList.remove("flex");
        listSection.classList.remove("pt-40");
        listSection.classList.add("pt-32");
        return;
    }

    container.classList.remove("hidden");
    container.classList.add("flex");
    listSection.classList.remove("pt-32");
    listSection.classList.add("pt-40");

    container.innerHTML = citiesData
        .map((city) => {
            const isActive = city.id === activeCityId;
            const offersCount = countOffersInCity(city.id);

            return `
                <button
                    type="button"
                    data-city-id="${city.id}"
                    onclick="selectCity('${city.id}')"
                    class="shrink-0 px-3.5 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-sm border ${
                        isActive
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-emerald-600/25"
                            : "bg-white/95 text-gray-700 border-gray-200 hover:bg-gray-50"
                    }"
                >
                    <span>${city.name}</span>
                    <span class="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        isActive ? "bg-white text-emerald-700" : "bg-gray-100 text-gray-600"
                    }">${offersCount}</span>
                </button>
            `;
        })
        .join("");

    const activeBtn = container.querySelector(`[data-city-id="${activeCityId}"]`);
    if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
        activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
}

function renderTopCategoryBar() {
    const container = document.getElementById("topCategoryBar");
    const visibleIds = new Set(["todas", ...TOP_SHORTCUT_IDS]);
    if (activeCategory !== "todas") {
        visibleIds.add(activeCategory);
    }

    const topItems = CATEGORIES.filter((c) => visibleIds.has(c.id));

    const drawerBtnHtml = `
        <button
            type="button"
            onclick="openCategoryDrawer()"
            class="shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shadow-sm border bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
        >
            <i class="fa-solid fa-bars-staggered text-[11px]"></i>
            <span>+ Categorias</span>
        </button>
    `;

    const pillsHtml = topItems
        .map((cat) => {
            const isActive = cat.id === activeCategory;
            return `
                <button
                    type="button"
                    onclick="selectCategory('${cat.id}')"
                    class="shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-sm border ${
                        isActive
                            ? "bg-gray-900 text-white border-gray-900"
                            : "bg-white/95 text-gray-700 border-gray-200/80 hover:bg-white"
                    }"
                >
                    <span>${cat.icon}</span>
                    <span>${cat.label}</span>
                </button>
            `;
        })
        .join("");

    container.innerHTML = drawerBtnHtml + pillsHtml;
}

function renderDrawerCategories() {
    const container = document.getElementById("drawerCategoriesList");
    const items = CATEGORIES.filter((c) => c.id !== "todas");

    container.innerHTML = items
        .map((cat) => {
            const isActive = cat.id === activeCategory;
            const count = countOffersInActiveCityByCategory(cat.id);

            return `
                <button
                    type="button"
                    onclick="selectCategoryFromDrawer('${cat.id}')"
                    class="w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition ${
                        isActive
                            ? "bg-emerald-600 text-white font-extrabold shadow-sm"
                            : "hover:bg-gray-100 text-gray-800 font-semibold"
                    }"
                >
                    <div class="flex items-center gap-2.5 min-w-0">
                        <span class="text-lg shrink-0">${cat.icon}</span>
                        <span class="text-xs sm:text-sm truncate">${cat.label}</span>
                    </div>
                    <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                        isActive
                            ? "bg-white/20 text-white"
                            : count > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-400"
                    }">${count}</span>
                </button>
            `;
        })
        .join("");
}

function countOffersInActiveCityByCategory(categoryId) {
    const nowMs = Date.now();
    return storesData
        .filter((s) => s.cityId === activeCityId)
        .reduce((acc, store) => {
            const matching = (store.offers || []).filter(
                (o) => isOfferVisibleNow(o, nowMs) && o.category === categoryId
            ).length;
            return acc + matching;
        }, 0);
}

function openCategoryDrawer() {
    renderDrawerCategories();
    document.getElementById("categoryDrawerBackdrop").classList.remove("hidden");
    const drawer = document.getElementById("categoryDrawer");
    drawer.classList.remove("closed");
    drawer.classList.add("open");
}

function closeCategoryDrawer() {
    const drawer = document.getElementById("categoryDrawer");
    drawer.classList.remove("open");
    drawer.classList.add("closed");
    document.getElementById("categoryDrawerBackdrop").classList.add("hidden");
}

function selectCategoryFromDrawer(catId) {
    closeCategoryDrawer();
    selectCategory(catId);
}

function openAdminFromDrawer() {
    closeCategoryDrawer();
    openAdminModal();
}

function populateCategorySelectModal() {
    const select = document.getElementById("formCategory");
    select.innerHTML = CATEGORIES.filter((c) => c.id !== "todas")
        .map((c) => `<option value="${c.id}">${c.icon} ${c.label}</option>`)
        .join("");
}

function normalizeText(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function getCombinedSuggestionPool() {
    const seen = new Set();
    const pool = [];

    storesData.forEach((st) => {
        (st.offers || []).forEach((of) => {
            const key = normalizeText(of.product);
            if (key && !seen.has(key)) {
                seen.add(key);
                pool.push({
                    name: of.product,
                    category: of.category || "mercearia",
                    unit: of.unit || "un",
                    tags: "",
                    fromHistory: true
                });
            }
        });
    });

    SMART_PRODUCT_CATALOG.forEach((item) => {
        const key = normalizeText(item.name);
        if (!seen.has(key)) {
            seen.add(key);
            pool.push({ ...item, fromHistory: false });
        }
    });

    return pool;
}

function handleProductInput(rawQuery) {
    const dropdown = document.getElementById("productSuggestionsDropdown");
    const selectedCat = document.getElementById("formCategory").value;
    const query = normalizeText(rawQuery).trim();
    const pool = getCombinedSuggestionPool();

    let matches = [];
    if (!query) {
        matches = pool.filter((item) => item.category === selectedCat).slice(0, 7);
    } else {
        matches = pool.filter((item) => {
            const hay = normalizeText(`${item.name} ${item.tags || ""}`);
            return hay.includes(query);
        });

        matches.sort((a, b) => {
            const aStarts = normalizeText(a.name).startsWith(query) ? 1 : 0;
            const bStarts = normalizeText(b.name).startsWith(query) ? 1 : 0;
            if (aStarts !== bStarts) return bStarts - aStarts;
            const aCat = a.category === selectedCat ? 1 : 0;
            const bCat = b.category === selectedCat ? 1 : 0;
            return bCat - aCat;
        });

        matches = matches.slice(0, 8);
    }

    if (!matches.length) {
        dropdown.classList.add("hidden");
        return;
    }

    dropdown.innerHTML = matches
        .map((item, idx) => {
            const catObj = CATEGORIES.find((c) => c.id === item.category);
            const icon = catObj ? catObj.icon : "🏷️";
            const catLabel = catObj ? catObj.label : item.category;

            return `
                <button
                    type="button"
                    onmousedown="applyProductSuggestion(${idx})"
                    data-sug-name="${encodeURIComponent(String(item.name || ""))}"
                    data-sug-cat="${item.category}"
                    data-sug-unit="${item.unit}"
                    class="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 flex items-center justify-between gap-2 transition"
                >
                    <div class="min-w-0">
                        <div class="text-xs sm:text-sm font-bold text-gray-900 truncate">${item.name}</div>
                        <div class="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                            <span>${icon} ${catLabel}</span>
                            <span>•</span>
                            <span class="uppercase font-semibold text-gray-600">${item.unit}</span>
                            ${item.fromHistory ? '<span class="bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded text-[9px] font-bold">Já usado</span>' : ""}
                        </div>
                    </div>
                    <span class="text-xs font-bold text-emerald-600 shrink-0">Usar</span>
                </button>
            `;
        })
        .join("");

    dropdown.classList.remove("hidden");
}

function applyProductSuggestion(index) {
    const dropdown = document.getElementById("productSuggestionsDropdown");
    const btn = dropdown.querySelectorAll("button")[index];
    if (!btn) return;

    const rawSugName = btn.getAttribute("data-sug-name") || "";
    const name = decodeURIComponent(rawSugName);
    const cat = btn.getAttribute("data-sug-cat");
    const unit = btn.getAttribute("data-sug-unit");

    document.getElementById("formProduct").value = name;
    if (cat && document.getElementById("formCategory").querySelector(`option[value="${cat}"]`)) {
        document.getElementById("formCategory").value = cat;
    }
    if (unit && document.getElementById("formUnit").querySelector(`option[value="${unit}"]`)) {
        document.getElementById("formUnit").value = unit;
    }

    dropdown.classList.add("hidden");
    document.getElementById("formPrice").focus();
}

function refreshProductSuggestions() {
    const input = document.getElementById("formProduct");
    if (
        document.activeElement === input ||
        !document.getElementById("productSuggestionsDropdown").classList.contains("hidden")
    ) {
        handleProductInput(input.value);
    }
}

function setupAutocompleteOutsideClick() {
    document.addEventListener("click", (e) => {
        const box = document.getElementById("productAutocompleteBox");
        const dropdown = document.getElementById("productSuggestionsDropdown");
        if (box && dropdown && !box.contains(e.target)) {
            dropdown.classList.add("hidden");
        }
    });
}

function countOffersInCity(cityId) {
    const nowMs = Date.now();
    return storesData
        .filter((s) => s.cityId === cityId)
        .reduce((acc, store) => acc + getActiveOffersForStore(store, nowMs).length, 0);
}

function selectCity(cityId) {
    activeCityId = cityId;
    closeBottomSheet();
    const city = citiesData.find((c) => c.id === cityId);
    if (city && map) {
        map.flyTo([city.lat, city.lng], city.zoom || 15, { duration: 1.0 });
    }
    updateAppUI();
}

function recenterCity() {
    const city = citiesData.find((c) => c.id === activeCityId) || citiesData[0];
    if (city && map) {
        map.flyTo([city.lat, city.lng], city.zoom || 15, { duration: 0.8 });
        showToast(`Centralizado em ${city.name}`);
    }
}

function selectCategory(catId) {
    activeCategory = catId;
    closeBottomSheet();
    updateAppUI();
}

function sanitizeAutofilledProductField() {
    const prodInput = document.getElementById("formProduct");
    if (!prodInput) return;
    const val = String(prodInput.value || "").trim();
    if (val.includes("@")) {
        prodInput.value = "";
    }
}

function setupSearchListener() {
    sanitizeAutofilledProductField();
    setTimeout(sanitizeAutofilledProductField, 350);
    setTimeout(sanitizeAutofilledProductField, 1100);
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("clearSearchBtn");

    input.value = "";
    searchQuery = "";
    clearBtn.classList.add("hidden");

    setTimeout(() => {
        if (document.activeElement !== input) {
            input.value = "";
            searchQuery = "";
            clearBtn.classList.add("hidden");
        }
    }, 350);

    input.addEventListener("input", (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        clearBtn.classList.toggle("hidden", searchQuery.length === 0);
        updateAppUI();
    });

    clearBtn.addEventListener("click", () => {
        input.value = "";
        searchQuery = "";
        clearBtn.classList.add("hidden");
        updateAppUI();
    });
}

function getActiveOffersForStore(store, nowMs = Date.now()) {
    return (store.offers || []).filter((offer) => isOfferVisibleNow(offer, nowMs));
}

function getFilteredStores() {
    const nowMs = Date.now();
    return storesData
        .filter((store) => store.cityId === activeCityId)
        .map((store) => {
            const matchingOffers = (store.offers || []).filter((offer) => {
                if (!isOfferVisibleNow(offer, nowMs)) return false;
                const matchCat = activeCategory === "todas" || offer.category === activeCategory;
                const matchSearch =
                    !searchQuery ||
                    String(offer.product || "").toLowerCase().includes(searchQuery) ||
                    String(store.name || "").toLowerCase().includes(searchQuery);
                return matchCat && matchSearch;
            });
            return { ...store, filteredOffers: matchingOffers };
        })
        .filter((store) => store.filteredOffers.length > 0);
}

function updateAppUI() {
    renderCityTabs();
    renderTopCategoryBar();
    renderDrawerCategories();

    const filteredStores = getFilteredStores();
    const totalFilteredOffers = filteredStores.reduce((sum, s) => sum + s.filteredOffers.length, 0);

    document.getElementById("totalOffersBadge").textContent = totalFilteredOffers;

    renderMapPins(filteredStores);
    renderListView(filteredStores);
}

function closeFloatingCascadePopover() {
    const pop = document.getElementById("floatingPinCascadePopover");
    if (pop) {
        pop.remove();
    }
}

function openFloatingCascadePopover(storeId, markerLatLng) {
    closeFloatingCascadePopover();
    closeBottomSheet();

    const filteredStores = getFilteredStores();
    const store =
        filteredStores.find((s) => String(s.id) === String(storeId)) ||
        storesData.find((s) => String(s.id) === String(storeId));
    if (!store) return;

    const nowMs = Date.now();
    const offers = [...(store.filteredOffers || store.offers || [])]
        .filter((o) => isOfferVisibleNow(o, nowMs))
        .sort((a, b) => a.price - b.price);

    if (offers.length === 0) return;

    selectedStoreId = store.id;
    renderMapPins(filteredStores);

    const mapEl = document.getElementById("map");
    if (!mapEl) return;

    let anchorX = Math.round(mapEl.clientWidth * 0.5);
    let anchorY = Math.round(mapEl.clientHeight * 0.42);
    if (map && markerLatLng) {
        const pt = map.latLngToContainerPoint(markerLatLng);
        anchorX = Math.round(pt.x);
        anchorY = Math.round(pt.y);
    }

    const popWidth = Math.min(290, Math.max(240, mapEl.clientWidth - 28));
    const leftPx = Math.min(
        Math.max(14, anchorX - Math.round(popWidth / 2)),
        Math.max(14, mapEl.clientWidth - popWidth - 14)
    );
    const estHeight = Math.min(310, 56 + offers.length * 64);
    const topPx = anchorY - estHeight - 16 >= 110
        ? anchorY - estHeight - 16
        : Math.min(anchorY + 28, Math.max(115, mapEl.clientHeight - estHeight - 120));

    const pop = document.createElement("div");
    pop.id = "floatingPinCascadePopover";
    pop.className = "fixed z-[1150] rounded-2xl border border-gray-200/90 shadow-2xl p-2.5 transition-all";
    pop.style.cssText = `
        left: ${leftPx}px;
        top: ${topPx}px;
        width: ${popWidth}px;
        max-height: 315px;
        overflow-y: auto;
        background: rgba(255, 255, 255, 0.90);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    `;
    pop.addEventListener("click", (ev) => ev.stopPropagation());

    const itemsHtml = offers
        .map((offer, idx) => {
            const emoji = CATEGORY_EMOJI[offer.category] || "🏷️";
            const discount =
                offer.oldPrice && offer.oldPrice > offer.price
                    ? Math.round(((offer.oldPrice - offer.price) / offer.oldPrice) * 100)
                    : null;
            const cascadeStyle = idx > 0
                ? "margin-top: -3px; background: rgba(255, 255, 255, 0.86);"
                : "background: rgba(255, 255, 255, 0.95);";

            return `
                <button type="button"
                        data-cascade-offer-id="${offer.id}"
                        style="${cascadeStyle}"
                        class="w-full text-left rounded-xl p-2.5 border ${idx === 0 ? "border-amber-400" : "border-gray-200/80"} hover:border-emerald-500 flex items-center justify-between gap-2 shadow-xs transition">
                    <div class="flex items-center gap-2 min-w-0">
                        <div class="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-base shrink-0">
                            ${emoji}
                        </div>
                        <div class="min-w-0">
                            <div class="text-xs font-extrabold text-gray-900 truncate">${offer.product}</div>
                            <div class="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5">
                                <span>#${idx + 1}</span>
                                ${discount ? `<span class="bg-red-600 text-white font-extrabold px-1 rounded">-${discount}%</span>` : ""}
                                <span>• ${formatOfferScheduleBadge(offer)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="text-right shrink-0">
                        <div class="text-xs sm:text-sm font-extrabold text-emerald-600">${formatBRL(offer.price)}</div>
                        <div class="text-[10px] text-gray-400">/ ${offer.unit || "un"}</div>
                    </div>
                </button>
            `;
        })
        .join("");

    pop.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 mb-1.5 border-b border-gray-200/80">
            <div class="min-w-0">
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">Escolha uma oferta</div>
                <div class="text-xs font-bold text-gray-900 truncate">${store.name} (${offers.length})</div>
            </div>
            <button type="button" id="closeFloatingCascadeBtn"
                    class="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center shrink-0 transition"
                    title="Fechar">
                <i class="fa-solid fa-xmark text-xs"></i>
            </button>
        </div>
        <div class="flex flex-col gap-1.5">
            ${itemsHtml}
        </div>
    `;

    document.body.appendChild(pop);

    const closeBtn = pop.querySelector("#closeFloatingCascadeBtn");
    if (closeBtn) {
        closeBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            closeFloatingCascadePopover();
        });
    }

    pop.querySelectorAll("[data-cascade-offer-id]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const chosenOfferId = btn.getAttribute("data-cascade-offer-id");
            closeFloatingCascadePopover();
            openStoreBottomSheet(store.id, chosenOfferId);
        });
    });
}

function ensurePlusBadgeOscillationStyle() {
    if (document.getElementById("plusBadgeOscillateStyle")) return;
    const style = document.createElement("style");
    style.id = "plusBadgeOscillateStyle";
    style.textContent = `
        @keyframes plusBadgeColorShift {
            0% {
                background-color: #dc2626;
                box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.55);
                transform: scale(1);
            }
            33% {
                background-color: #ea580c;
                box-shadow: 0 0 0 4px rgba(234, 88, 12, 0.25);
                transform: scale(1.06);
            }
            66% {
                background-color: #d97706;
                box-shadow: 0 0 0 5px rgba(217, 119, 6, 0.22);
                transform: scale(1.08);
            }
            100% {
                background-color: #dc2626;
                box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.55);
                transform: scale(1);
            }
        }
        [data-plus-badge="1"] {
            animation: plusBadgeColorShift 2.2s ease-in-out infinite;
            will-change: background-color, transform, box-shadow;
        }
    `;
    document.head.appendChild(style);
}

function renderMapPins(stores) {
    if (!markersLayer) return;
    ensurePlusBadgeOscillationStyle();
    markersLayer.clearLayers();

    stores.forEach((store) => {
        const sortedOffers = [...store.filteredOffers].sort((a, b) => a.price - b.price);
        const mainOffer = sortedOffers[0];
        const extraCount = sortedOffers.length - 1;
        const emoji = CATEGORY_EMOJI[mainOffer.category] || "🏷️";
        const isSelected = String(store.id) === String(selectedStoreId);
        const highlight = isStoreHighlighted(store, mainOffer);

        const pinHtml = `
            <div class="offer-pin ${highlight ? "featured" : ""} ${isSelected ? "active" : ""}">
                <div class="w-7 h-7 rounded-full ${highlight ? "bg-amber-100" : "bg-emerald-50"} flex items-center justify-center text-base shrink-0">
                    ${emoji}
                </div>
                <div class="leading-none pr-0.5">
                    <div class="flex items-center gap-1">
                        ${highlight ? '<i class="fa-solid fa-star text-[9px] text-amber-500"></i>' : ""}
                        <span class="text-[10px] font-semibold text-gray-500 truncate max-w-[78px]">${mainOffer.shortName || mainOffer.product}</span>
                    </div>
                    <div class="text-xs font-extrabold ${highlight ? "text-amber-700" : "text-emerald-700"} mt-0.5">
                        ${formatBRL(mainOffer.price)}
                    </div>
                </div>
                ${
                    extraCount > 0
                        ? `
                    <span data-plus-badge="1" title="Mais ofertas disponíveis" class="ml-0.5 bg-red-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shadow-sm">
                        +${extraCount}
                    </span>
                `
                        : ""
                }
            </div>
        `;

        const customIcon = L.divIcon({
            className: "custom-pin-wrapper",
            html: pinHtml,
            iconSize: [0, 0],
            iconAnchor: [0, 0]
        });

        const marker = L.marker([store.lat, store.lng], { icon: customIcon });
        marker.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            const clickedPlusBadge = Boolean(
                e &&
                e.originalEvent &&
                e.originalEvent.target &&
                e.originalEvent.target.closest &&
                e.originalEvent.target.closest('[data-plus-badge="1"]')
            );
            if (extraCount > 0 && clickedPlusBadge) {
                openFloatingCascadePopover(store.id, e.latlng || marker.getLatLng());
            } else {
                closeFloatingCascadePopover();
                openStoreBottomSheet(store.id, mainOffer.id);
            }
        });

        markersLayer.addLayer(marker);
    });
}

function getStoreBadgeLabel(store) {
    const plan = getEffectivePlanForStore(store);
    if (plan === "master_1") return "MASTER 1";
    if (plan === "master_2") return "MASTER 2";
    if (plan === "basico") return "BÁSICO";
    return "PARCEIRO DESTAQUE";
}

function scrollStoreCarouselBy(direction = 1) {
    const carouselEl = document.getElementById("sheetOffersCarousel");
    if (!carouselEl) return;
    const step = Math.max(200, Math.round(carouselEl.clientWidth * 0.78));
    carouselEl.scrollBy({
        left: direction * step,
        behavior: "smooth"
    });
}

function updateStoreCarouselNavState() {
    const carouselEl = document.getElementById("sheetOffersCarousel");
    const prevBtn = document.getElementById("sheetCarouselPrevBtn");
    const nextBtn = document.getElementById("sheetCarouselNextBtn");
    const counterEl = document.getElementById("sheetCarouselCounter");
    const dotsEl = document.getElementById("sheetCarouselDots");
    if (!carouselEl) return;

    const cards = Array.from(carouselEl.querySelectorAll("[data-sheet-offer-card]"));
    const total = cards.length;
    const maxScroll = Math.max(0, carouselEl.scrollWidth - carouselEl.clientWidth);
    const currentScroll = carouselEl.scrollLeft;

    if (prevBtn) {
        const atStart = currentScroll <= 6;
        prevBtn.disabled = atStart;
        prevBtn.classList.toggle("opacity-35", atStart);
        prevBtn.classList.toggle("pointer-events-none", atStart);
    }

    if (nextBtn) {
        const atEnd = maxScroll <= 6 || currentScroll >= maxScroll - 6;
        nextBtn.disabled = atEnd;
        nextBtn.classList.toggle("opacity-35", atEnd);
        nextBtn.classList.toggle("pointer-events-none", atEnd);
    }

    if (total > 0) {
        let activeIdx = 0;
        let minDist = Infinity;
        cards.forEach((card, idx) => {
            const dist = Math.abs(card.offsetLeft - currentScroll);
            if (dist < minDist) {
                minDist = dist;
                activeIdx = idx;
            }
        });

        if (counterEl) {
            counterEl.textContent = `${activeIdx + 1}/${total}`;
        }

        if (dotsEl) {
            dotsEl.querySelectorAll("[data-sheet-dot-idx]").forEach((dot, idx) => {
                const isCurrent = idx === activeIdx;
                dot.className = isCurrent
                    ? "w-4 h-1.5 rounded-full bg-emerald-600 transition-all"
                    : "w-1.5 h-1.5 rounded-full bg-gray-300 hover:bg-gray-400 transition-all";
            });
        }
    }
}

function openStoreBottomSheet(storeId, preferredOfferId = null) {
    closeFloatingCascadePopover();
    selectedStoreId = storeId;
    const filteredStores = getFilteredStores();
    const store =
        filteredStores.find((s) => String(s.id) === String(storeId)) ||
        storesData.find((s) => String(s.id) === String(storeId));
    if (!store) return;

    const nowMs = Date.now();
    const rawOffers = (store.filteredOffers || store.offers || []).filter((o) => isOfferVisibleNow(o, nowMs));
    if (rawOffers.length === 0) {
        closeBottomSheet();
        return;
    }

    const offersToShow = [...rawOffers];
    if (preferredOfferId) {
        const prefIdx = offersToShow.findIndex((o) => String(o.id) === String(preferredOfferId));
        if (prefIdx > 0) {
            const [chosen] = offersToShow.splice(prefIdx, 1);
            offersToShow.unshift(chosen);
        }
    }

    const paid = hasPaidPlan(store);
    const highlight = isStoreHighlighted(store, offersToShow[0]);

    renderMapPins(filteredStores);
    if (map) {
        map.panTo([store.lat - 0.0012, store.lng], { animate: true });
    }

    const headerEl = document.getElementById("sheetStoreHeader");
    headerEl.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap min-w-0">
                <h3 class="text-base sm:text-lg font-extrabold text-gray-900 truncate">${store.name}</h3>
                ${
                    highlight
                        ? `
                    <span class="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                        <i class="fa-solid fa-star text-amber-500"></i> ${getStoreBadgeLabel(store)}
                    </span>
                `
                        : ""
                }
            </div>
            ${
                offersToShow.length > 1
                    ? `
                <div class="flex items-center gap-1.5 shrink-0 mr-6">
                    <span id="sheetCarouselCounter" class="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        1/${offersToShow.length}
                    </span>
                    <button type="button" id="sheetCarouselPrevBtn" onclick="scrollStoreCarouselBy(-1)"
                            class="w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-gray-50 active:scale-95 text-gray-700 flex items-center justify-center shadow-xs transition"
                            title="Oferta anterior">
                        <i class="fa-solid fa-chevron-left text-[11px]"></i>
                    </button>
                    <button type="button" id="sheetCarouselNextBtn" onclick="scrollStoreCarouselBy(1)"
                            class="w-7 h-7 rounded-full border border-emerald-500 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white flex items-center justify-center shadow-xs transition"
                            title="Próxima oferta">
                        <i class="fa-solid fa-chevron-right text-[11px]"></i>
                    </button>
                </div>
            `
                    : ""
            }
        </div>
        <div class="flex items-center gap-2 text-xs text-gray-500 mt-1 flex-wrap">
            <span class="text-emerald-600 font-bold flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span> Aberto
            </span>
            ${store.distance ? `<span>• ${store.distance}</span>` : ""}
            ${store.address ? `<span class="truncate">• ${store.address}</span>` : ""}
        </div>
    `;

    const carouselEl = document.getElementById("sheetOffersCarousel");
    carouselEl.className = "flex gap-2.5 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth";
    carouselEl.innerHTML = offersToShow
        .map((offer, idx) => {
            const emoji = CATEGORY_EMOJI[offer.category] || "🏷️";
            const discount =
                offer.oldPrice && offer.oldPrice > offer.price
                    ? Math.round(((offer.oldPrice - offer.price) / offer.oldPrice) * 100)
                    : null;
            const auditLabel = formatOfferAuditText(offer);
            const isSelectedOffer = Boolean(preferredOfferId && idx === 0);

            return `
                <div data-sheet-offer-card="${idx}"
                     class="snap-start min-w-[210px] max-w-[228px] w-[72vw] sm:w-[225px] ${isSelectedOffer ? "bg-amber-50/70 border-amber-400 ring-1 ring-amber-200" : "bg-gray-50 border-gray-200/90"} rounded-2xl p-3 border flex flex-col justify-between shrink-0 relative">
                    ${
                        discount
                            ? `
                        <span class="absolute top-2.5 right-2.5 bg-red-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg">
                            -${discount}%
                        </span>
                    `
                            : ""
                    }
                    <div>
                        <div class="w-11 h-11 rounded-xl bg-white shadow-sm border border-gray-100 flex items-center justify-center text-2xl mb-2">
                            ${emoji}
                        </div>
                        <h4 class="font-bold text-gray-900 text-xs sm:text-sm line-clamp-2 leading-snug">${offer.product}</h4>
                    </div>
                    <div class="mt-2.5 pt-2 border-t border-gray-200/70">
                        ${offer.oldPrice ? `<span class="text-[11px] text-gray-400 line-through block">De ${formatBRL(offer.oldPrice)}</span>` : ""}
                        <div class="text-lg font-extrabold text-emerald-600 leading-tight">
                            ${formatBRL(offer.price)} <span class="text-xs font-semibold text-gray-500">/ ${offer.unit || "un"}</span>
                        </div>
                        <div class="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                            <i class="fa-regular fa-clock"></i> ${formatOfferScheduleBadge(offer)}
                        </div>
                        ${
                            auditLabel
                                ? `
                            <div class="mt-1.5 text-[10px] text-gray-500 leading-tight flex items-start gap-1">
                                <i class="fa-solid fa-shield-halved text-gray-400 mt-0.5 shrink-0"></i>
                                <span>${auditLabel}</span>
                            </div>
                        `
                                : ""
                        }
                        ${
                            paid
                                ? `
                            <div class="mt-2.5 pt-2 border-t border-gray-200/70 flex items-center gap-1.5">
                                <button type="button" onclick="editPaidOfferPrice('${store.id}', '${offer.id}')" class="flex-1 py-1.5 px-2 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-[11px] font-bold text-gray-700 flex items-center justify-center gap-1 transition" title="Alterar preço (exige PIN da loja)">
                                    <i class="fa-solid fa-lock text-amber-600 text-[10px]"></i> Preço
                                </button>
                                <button type="button" onclick="deletePaidOffer('${store.id}', '${offer.id}')" class="py-1.5 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-[11px] font-bold text-red-700 flex items-center justify-center gap-1 transition" title="Excluir oferta (exige PIN da loja)">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            </div>
                        `
                                : ""
                        }
                    </div>
                </div>
            `;
        })
        .join("");

    let navStrip = document.getElementById("sheetCarouselNavStrip");
    if (!navStrip) {
        navStrip = document.createElement("div");
        navStrip.id = "sheetCarouselNavStrip";
        navStrip.className = "mt-1.5 flex items-center justify-between gap-2 text-[11px] text-gray-500";
        carouselEl.parentNode.insertBefore(navStrip, carouselEl.nextSibling);
    }

    if (offersToShow.length > 1) {
        const dotsHtml = offersToShow
            .map((_, idx) => {
                return `<button type="button" data-sheet-dot-idx="${idx}" onclick="scrollToStoreOfferCard(${idx})" aria-label="Ir para oferta ${idx + 1}" class="${idx === 0 ? "w-4 h-1.5 rounded-full bg-emerald-600 transition-all" : "w-1.5 h-1.5 rounded-full bg-gray-300 hover:bg-gray-400 transition-all"}"></button>`;
            })
            .join("");

        navStrip.className = "mt-1.5 flex items-center justify-between gap-2 text-[11px] text-gray-500";
        navStrip.innerHTML = `
            <span class="inline-flex items-center gap-1 font-semibold text-gray-600">
                <i class="fa-solid fa-arrows-left-right text-[10px] text-emerald-600"></i>
                <span>Arraste ou use &lt; &gt; para ver as demais</span>
            </span>
            <div id="sheetCarouselDots" class="flex items-center gap-1">${dotsHtml}</div>
        `;
    } else {
        navStrip.className = "hidden";
        navStrip.innerHTML = "";
    }

    carouselEl.scrollLeft = 0;
    if (!carouselEl._navBound) {
        carouselEl._navBound = true;
        carouselEl.addEventListener("scroll", updateStoreCarouselNavState, { passive: true });
    }
    setTimeout(updateStoreCarouselNavState, 60);

    const firstOffer = offersToShow[0];
    const firstAudit = firstOffer ? formatOfferAuditText(firstOffer) : "";
    const actionsEl = document.getElementById("sheetActionButtons");

    if (firstOffer) {
        const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`;
        const phone = String(store.whatsapp || "").replace(/\D/g, "") || SUPPORT_WHATSAPP;
        const waText = encodeURIComponent(
            `Olá! Vi a oferta de *${firstOffer.product}* por *${formatBRL(firstOffer.price)}* (${firstAudit}) no OnTáBaratto de Centenário do Sul e gostaria de saber mais.`
        );
        const waUrl = `https://wa.me/${phone}?text=${waText}`;
        const allowRoute = canStoreUseRoute(store);

        if (allowRoute) {
            actionsEl.innerHTML = `
                <div class="grid grid-cols-12 gap-2">
                    <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer"
                       class="col-span-5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs sm:text-sm py-3 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition">
                        <i class="fa-solid fa-diamond-turn-right"></i>
                        <span>Traçar Rota</span>
                    </a>
                    <a href="${waUrl}" target="_blank" rel="noopener noreferrer"
                       class="col-span-5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm py-3 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition">
                        <i class="fa-brands fa-whatsapp text-base"></i>
                        <span>WhatsApp</span>
                    </a>
                    <button type="button" onclick="shareStoreOffer('${store.name.replace(/'/g, "'")}', '${firstOffer.product.replace(/'/g, "'")}', '${formatBRL(firstOffer.price)}', '${firstAudit.replace(/'/g, "'")}')"
                       class="col-span-2 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 font-bold py-3 rounded-xl flex items-center justify-center transition"
                       title="Compartilhar oferta">
                        <i class="fa-solid fa-share-nodes"></i>
                    </button>
                </div>
            `;
        } else {
            actionsEl.innerHTML = `
                <div class="space-y-1.5">
                    <div class="grid grid-cols-12 gap-2">
                        <a href="${waUrl}" target="_blank" rel="noopener noreferrer"
                           class="col-span-10 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm py-3 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition">
                            <i class="fa-brands fa-whatsapp text-base"></i>
                            <span>Chamar no WhatsApp</span>
                        </a>
                        <button type="button" onclick="shareStoreOffer('${store.name.replace(/'/g, "'")}', '${firstOffer.product.replace(/'/g, "'")}', '${formatBRL(firstOffer.price)}', '${firstAudit.replace(/'/g, "'")}')"
                           class="col-span-2 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 font-bold py-3 rounded-xl flex items-center justify-center transition"
                           title="Compartilhar oferta">
                            <i class="fa-solid fa-share-nodes"></i>
                        </button>
                    </div>
                    <div class="text-[11px] text-gray-500 text-center">
                        Traçar Rota GPS liberado a partir do plano <strong>Básico</strong>.
                    </div>
                </div>
            `;
        }
    } else {
        actionsEl.innerHTML = "";
    }

    const sheet = document.getElementById("storeBottomSheet");
    sheet.classList.remove("closed");
    sheet.classList.add("open");
}

function scrollToStoreOfferCard(idx) {
    const carouselEl = document.getElementById("sheetOffersCarousel");
    if (!carouselEl) return;
    const card = carouselEl.querySelector(`[data-sheet-offer-card="${idx}"]`);
    if (card) {
        carouselEl.scrollTo({
            left: Math.max(0, card.offsetLeft - 4),
            behavior: "smooth"
        });
    }
}

function closeBottomSheet() {
    closeFloatingCascadePopover();
    selectedStoreId = null;
    const sheet = document.getElementById("storeBottomSheet");
    sheet.classList.remove("open");
    sheet.classList.add("closed");
    renderMapPins(getFilteredStores());
}

let _activeSharePayload = null;

function isDesktopDeviceForShare() {
    const ua = String(navigator.userAgent || "").toLowerCase();
    const isMobileUa = /android|iphone|ipad|ipod|windows phone|mobile/.test(ua);
    const hasTouch = (navigator.maxTouchPoints || 0) > 1 && window.innerWidth < 900;
    return !isMobileUa && !hasTouch;
}

function closeShareOfferModal() {
    const modal = document.getElementById("customShareOfferModal");
    if (modal) modal.remove();
}

async function copyCurrentShareText() {
    if (!_activeSharePayload) return;
    const text = _activeSharePayload.shareText;
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
            await navigator.clipboard.writeText(text);
            ok = true;
        } catch (_) {}
    }
    if (!ok) {
        try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            ok = document.execCommand("copy");
            document.body.removeChild(ta);
        } catch (_) {}
    }
    showToast(ok ? "Texto e link da oferta copiados!" : "Não foi possível copiar automaticamente.");
}

async function triggerNativeMobileShareFromModal() {
    if (!_activeSharePayload) return;
    const { shareText, appUrl } = _activeSharePayload;
    if (navigator.share) {
        try {
            if (navigator.canShare) {
                const resp = await requisicaoComLimiteTempo("icone-horizontal-branco-1200.jpeg", {}, NETWORK_TIMEOUT_MS);
                if (resp && resp.ok) {
                    const blob = await resp.blob();
                    const file = new File([blob], "icone-horizontal-branco-1200.jpeg", {
                        type: blob.type || "image/jpeg"
                    });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            title: "OnTáBaratto",
                            text: shareText,
                            files: [file]
                        });
                        closeShareOfferModal();
                        return;
                    }
                }
            }
            await navigator.share({
                title: "OnTáBaratto",
                text: shareText,
                url: appUrl
            });
            closeShareOfferModal();
        } catch (err) {
            if (err && err.name !== "AbortError") {
                showToast("Não foi possível abrir o compartilhamento do sistema.");
            }
        }
    }
}

function openShareOfferModal(payload) {
    closeShareOfferModal();
    _activeSharePayload = payload;

    const { storeName, product, price, auditInfo, shareText, appUrl } = payload;
    const encodedText = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(appUrl);

    const waUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;
    const tgUrl = `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
    const xUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;

    const overlay = document.createElement("div");
    overlay.id = "customShareOfferModal";
    overlay.className = "fixed inset-0 z-[1300] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4";
    overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeShareOfferModal();
    });

    const hasSystemShare = Boolean(navigator.share);

    overlay.innerHTML = `
        <div class="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden animate-fadeIn">
            <div class="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">Compartilhar Oferta</div>
                    <h4 class="text-sm sm:text-base font-extrabold text-gray-900 truncate">${product} • ${price}</h4>
                </div>
                <button type="button" onclick="closeShareOfferModal()"
                        class="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center shrink-0 transition"
                        title="Fechar">
                    <i class="fa-solid fa-xmark text-sm"></i>
                </button>
            </div>

            <div class="p-4 space-y-3.5">
                <div class="rounded-2xl bg-gray-50 border border-gray-200/80 p-3 text-xs text-gray-700 space-y-1">
                    <div class="font-bold text-gray-900">📍 ${storeName}</div>
                    ${auditInfo ? `<div class="text-[11px] text-gray-500">🕒 ${auditInfo}</div>` : ""}
                    <div class="text-[11px] text-emerald-700 truncate">${appUrl}</div>
                </div>

                <div class="grid grid-cols-2 gap-2">
                    <a href="${waUrl}" target="_blank" rel="noopener noreferrer" onclick="closeShareOfferModal()"
                       class="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition">
                        <i class="fa-brands fa-whatsapp text-base"></i>
                        <span>WhatsApp</span>
                    </a>

                    <a href="${fbUrl}" target="_blank" rel="noopener noreferrer" onclick="closeShareOfferModal()"
                       class="py-2.5 px-3 rounded-xl bg-[#1877F2] hover:opacity-95 active:scale-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition">
                        <i class="fa-brands fa-facebook text-base"></i>
                        <span>Facebook</span>
                    </a>

                    <a href="${tgUrl}" target="_blank" rel="noopener noreferrer" onclick="closeShareOfferModal()"
                       class="py-2.5 px-3 rounded-xl bg-[#229ED9] hover:opacity-95 active:scale-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition">
                        <i class="fa-brands fa-telegram text-base"></i>
                        <span>Telegram</span>
                    </a>

                    <a href="${xUrl}" target="_blank" rel="noopener noreferrer" onclick="closeShareOfferModal()"
                       class="py-2.5 px-3 rounded-xl bg-gray-900 hover:bg-black active:scale-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition">
                        <i class="fa-brands fa-x-twitter text-base"></i>
                        <span>X / Twitter</span>
                    </a>
                </div>

                <div class="grid ${hasSystemShare ? "grid-cols-2" : "grid-cols-1"} gap-2 pt-1">
                    <button type="button" onclick="copyCurrentShareText()"
                            class="py-2.5 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-800 font-bold text-xs flex items-center justify-center gap-1.5 transition">
                        <i class="fa-regular fa-copy"></i>
                        <span>Copiar texto e link</span>
                    </button>

                    ${
                        hasSystemShare
                            ? `
                        <button type="button" onclick="triggerNativeMobileShareFromModal()"
                                class="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 active:scale-95 text-amber-900 font-bold text-xs flex items-center justify-center gap-1.5 transition">
                            <i class="fa-solid fa-share-from-square"></i>
                            <span>Mais apps (Instagram...)</span>
                        </button>
                    `
                            : ""
                    }
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
}

async function shareStoreOffer(storeName, product, price, auditInfo) {
    const appUrl = window.location.origin + window.location.pathname;
    const stampLine = auditInfo ? `\n🕒 ${auditInfo}` : "";
    const shareText =
        `🔥 *OnTáBaratto* — Onde tá barato!\n` +
        `*${product}* por apenas *${price}*\n` +
        `📍 Local: ${storeName}${stampLine}\n` +
        `${appUrl}`;

    openShareOfferModal({
        storeName,
        product,
        price,
        auditInfo,
        shareText,
        appUrl
    });
}

function toggleViewMode() {
    viewMode = viewMode === "map" ? "list" : "map";
    const listSection = document.getElementById("listViewSection");
    const toggleIcon = document.getElementById("toggleViewIcon");
    const toggleText = document.getElementById("toggleViewText");

    closeBottomSheet();

    if (viewMode === "list") {
        listSection.classList.remove("hidden");
        toggleIcon.className = "fa-solid fa-map-location-dot text-emerald-400";
        toggleText.textContent = "Voltar ao Mapa";
    } else {
        listSection.classList.add("hidden");
        toggleIcon.className = "fa-solid fa-list-ul text-emerald-400";
        toggleText.textContent = "Ver em Lista";
        if (map) setTimeout(() => map.invalidateSize(), 150);
    }
}

function renderListView(filteredStores) {
    const city = citiesData.find((c) => c.id === activeCityId) || citiesData[0];
    document.getElementById("listViewTitle").textContent = `Ofertas em ${city.name}`;

    const allOffers = [];
    filteredStores.forEach((store) => {
        store.filteredOffers.forEach((offer) => {
            allOffers.push({ ...offer, store });
        });
    });

    allOffers.sort((a, b) => {
        const ha = isStoreHighlighted(a.store, a);
        const hb = isStoreHighlighted(b.store, b);
        if (ha !== hb) return ha ? -1 : 1;
        return a.price - b.price;
    });

    const container = document.getElementById("listViewCards");
    if (allOffers.length === 0) {
        container.innerHTML = `
            <div class="col-span-full text-center py-12 bg-white rounded-3xl border border-gray-200 p-6">
                <div class="text-4xl mb-2">🔍</div>
                <h3 class="font-bold text-gray-800">Nenhuma oferta encontrada</h3>
                <p class="text-xs text-gray-500 mt-1">Tente mudar o filtro de categoria ou buscar outro produto.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = allOffers
        .map((item) => {
            const emoji = CATEGORY_EMOJI[item.category] || "🏷️";
            const paid = hasPaidPlan(item.store);
            const highlight = isStoreHighlighted(item.store, item);
            const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${item.store.lat},${item.store.lng}`;
            const auditLabel = formatOfferAuditText(item);

            return `
                <div class="bg-white rounded-2xl p-3.5 shadow-sm border ${
                    highlight ? "border-amber-300 ring-1 ring-amber-200" : "border-gray-200"
                } flex flex-col justify-between">
                    <div>
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-center gap-2.5">
                                <div class="w-12 h-12 rounded-xl ${
                                    highlight ? "bg-amber-50" : "bg-gray-100"
                                } flex items-center justify-center text-2xl shrink-0">
                                    ${emoji}
                                </div>
                                <div>
                                    ${
                                        highlight
                                            ? `<span class="text-[10px] font-extrabold text-amber-600 uppercase tracking-wider"><i class="fa-solid fa-star"></i> Destaque</span>`
                                            : ""
                                    }
                                    <h4 class="font-bold text-gray-900 text-sm leading-snug">${item.product}</h4>
                                    <p class="text-xs text-gray-500 mt-0.5"><i class="fa-solid fa-store text-gray-400 mr-1"></i>${item.store.name}</p>
                                </div>
                            </div>
                        </div>
                        <div class="mt-2 flex flex-wrap items-center gap-1.5">
                            <span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                                <i class="fa-regular fa-clock"></i> ${formatOfferScheduleBadge(item)}
                            </span>
                        </div>
                        ${
                            auditLabel
                                ? `
                            <div class="mt-1.5 text-[10px] text-gray-500 flex items-center gap-1">
                                <i class="fa-solid fa-shield-halved text-gray-400"></i>
                                <span>${auditLabel}</span>
                            </div>
                        `
                                : ""
                        }
                    </div>

                    <div class="mt-3 pt-2.5 border-t border-gray-100 flex items-end justify-between">
                        <div>
                            ${item.oldPrice ? `<span class="text-[11px] text-gray-400 line-through block">De ${formatBRL(item.oldPrice)}</span>` : ""}
                            <span class="text-lg font-extrabold text-emerald-600">${formatBRL(item.price)}</span>
                            <span class="text-xs text-gray-500"> / ${item.unit || "un"}</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="locateOnMapFromList('${item.store.id}')" class="px-2.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition" title="Ver pino no mapa">
                                <i class="fa-solid fa-map-pin"></i> Mapa
                            </button>
                            ${
                                paid
                                    ? `
                                <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
                                    Rota
                                </a>
                            `
                                    : ""
                            }
                        </div>
                    </div>
                </div>
            `;
        })
        .join("");
}

function locateOnMapFromList(storeId) {
    if (viewMode === "list") {
        toggleViewMode();
    }
    setTimeout(() => {
        openStoreBottomSheet(storeId);
    }, 250);
}

function populateCitySelects(selectedCityId) {
    const targetId = selectedCityId || activeCityId;
    const optionsHtml = citiesData
        .map((c) => `<option value="${c.id}" ${c.id === targetId ? "selected" : ""}>${c.name}</option>`)
        .join("");
    document.getElementById("newStoreCity").innerHTML = optionsHtml;

    const singleCity = citiesData.length <= 1;
    document.getElementById("newStoreCityWrapper").classList.toggle("hidden", singleCity);
    document.getElementById("newStorePlanWrapper").classList.toggle("sm:col-span-2", singleCity);
}

function openMerchantModal(tab) {
    try {
        ensureDomSupportElements();
    } catch (e) { console.warn(e); }
    try {
        if (typeof closeCategoryDrawer === "function") closeCategoryDrawer();
    } catch (e) { console.warn(e); }
    try {
        if (typeof populateCitySelects === "function") populateCitySelects(activeCityId);
    } catch (e) { console.warn(e); }

    try {
        if (identifiedMerchantStoreId && unlockedStoreIds.has(String(identifiedMerchantStoreId))) {
            const st = storesData.find((s) => String(s.id) === String(identifiedMerchantStoreId));
            if (st) {
                setIdentifiedMerchantStore(st);
            } else {
                clearIdentifiedMerchant();
            }
        } else {
            clearIdentifiedMerchant();
        }
    } catch (e) { console.warn(e); }

    const modalEl = document.getElementById("merchantModal");
    if (modalEl) {
        modalEl.classList.remove("hidden");
    }
    try {
        switchMerchantTab(tab || "offer");
    } catch (e) { console.warn(e); }
}

function closeMerchantModal() {
    document.getElementById("productSuggestionsDropdown").classList.add("hidden");
    document.getElementById("merchantModal").classList.add("hidden");
}

function switchMerchantTab(tab) {
    ensureDomSupportElements();
    const tabOfferBtn = document.getElementById("tabOfferBtn");
    const tabStoreBtn = document.getElementById("tabStoreBtn");
    const tabSupportBtn = document.getElementById("tabSupportBtn");

    const activeCls = "py-2.5 rounded-lg text-xs font-extrabold bg-white text-emerald-700 shadow-sm transition";
    const idleCls = "py-2.5 rounded-lg text-xs font-bold text-gray-600 hover:text-gray-900 transition";

    if (tabOfferBtn) tabOfferBtn.className = tab === "offer" ? activeCls : idleCls;
    if (tabStoreBtn) tabStoreBtn.className = tab === "store" ? activeCls : idleCls;
    if (tabSupportBtn) tabSupportBtn.className = tab === "support" ? activeCls : idleCls;

    const offerFormEl = document.getElementById("offerForm");
    const storeFormEl = document.getElementById("storeForm");
    const pinBoxEl = document.getElementById("createdStorePinBox");
    const supportBoxEl = document.getElementById("supportTabBox");

    if (offerFormEl) offerFormEl.classList.toggle("hidden", tab !== "offer");
    if (supportBoxEl) supportBoxEl.classList.toggle("hidden", tab !== "support");

    const isStoreTab = tab === "store";
    const hasPendingPinScreen = Boolean(pendingNewStoreAfterPin);
    if (storeFormEl) storeFormEl.classList.toggle("hidden", !isStoreTab || hasPendingPinScreen);
    if (pinBoxEl) pinBoxEl.classList.toggle("hidden", !isStoreTab || !hasPendingPinScreen);

    if (tab === "offer") {
        document.getElementById("merchantModalTitle").textContent = "Publicar Oferta no Mapa";
        updateStoreLimitBanner();
    } else if (tab === "store") {
        document.getElementById("merchantModalTitle").textContent = hasPendingPinScreen
            ? "PIN e Ativação da Loja"
            : "Cadastrar Loja no Mapa";
        syncCreatedStorePixUI();
        if (!hasPendingPinScreen) {
            initPickerMap();
        }
    } else if (tab === "support") {
        document.getElementById("merchantModalTitle").textContent = "Suporte & Planos";
    }
}

function continueToOfferAfterPin() {
    if (!pendingNewStoreAfterPin) {
        switchMerchantTab("offer");
        return;
    }
    const store = pendingNewStoreAfterPin;
    pendingNewStoreAfterPin = null;
    unlockedStoreIds.add(String(store.id));
    setIdentifiedMerchantStore(store);
    switchMerchantTab("offer");
}

function initPickerMap() {
    const city = citiesData.find((c) => c.id === document.getElementById("newStoreCity").value) || citiesData[0];
    if (!pickerMap) {
        pickerMap = L.map("pickerMap", { zoomControl: true }).setView([city.lat, city.lng], city.zoom || 15);
        attachOsmTiles(pickerMap);
        pickerMap.on("click", (e) => setPickerCoords(e.latlng.lat, e.latlng.lng));
    }
    setTimeout(() => {
        if (pickerMap) {
            pickerMap.invalidateSize();
            pickerMap.setView([city.lat, city.lng], city.zoom || 15);
        }
    }, 120);
}

function centerPickerOnSelectedCity() {
    lastGeocodedQuery = "";
    const city = citiesData.find((c) => c.id === document.getElementById("newStoreCity").value);
    if (city && pickerMap) {
        pickerMap.setView([city.lat, city.lng], city.zoom || 15);
    }
}

function setPickerCoords(lat, lng) {
    const fLat = Number(lat).toFixed(6);
    const fLng = Number(lng).toFixed(6);
    document.getElementById("newStoreLat").value = fLat;
    document.getElementById("newStoreLng").value = fLng;
    if (!pickerMap) return;
    if (!pickerMarker) {
        pickerMarker = L.marker([lat, lng], { draggable: true }).addTo(pickerMap);
        pickerMarker.on("dragend", () => {
            const pos = pickerMarker.getLatLng();
            setPickerCoords(pos.lat, pos.lng);
        });
    } else {
        pickerMarker.setLatLng([lat, lng]);
    }
}

function useGpsInPicker() {
    if (!navigator.geolocation) {
        showToast("GPS não disponível.");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const { latitude, longitude } = pos.coords;
            if (pickerMap) pickerMap.setView([latitude, longitude], 17);
            setPickerCoords(latitude, longitude);
        },
        () => showToast("Não foi possível obter o GPS.")
    );
}

async function geocodeStoreAddress(silentIfEmpty = false) {
    const citySelect = document.getElementById("newStoreCity");
    const addressInput = document.getElementById("newStoreAddress");
    const numberInput = document.getElementById("newStoreNumber");
    const btn = document.getElementById("geocodeAddressBtn");

    const cityObj =
        citiesData.find((c) => c.id === (citySelect ? citySelect.value : activeCityId)) || citiesData[0];
    const street = addressInput ? addressInput.value.trim() : "";
    const number = numberInput ? numberInput.value.trim() : "";

    if (!street) {
        if (!silentIfEmpty) showToast("Digite a rua e o número para localizar no mapa.");
        return;
    }

    const streetWithNumber = number && !street.includes(number) ? `${street}, ${number}` : street;
    const cityName = cityObj ? cityObj.name : "Centenário do Sul";
    const fullQuery = `${streetWithNumber}, ${cityName}, Paraná, Brasil`;

    if (silentIfEmpty && fullQuery === lastGeocodedQuery) return;
    lastGeocodedQuery = fullQuery;

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Buscando...</span>';
    }

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(fullQuery)}`;
        const resp = await requisicaoComLimiteTempo(url, { headers: { Accept: "application/json" } }, NETWORK_TIMEOUT_MS);
        if (resp && resp.ok) {
            const results = await resp.json();
            if (Array.isArray(results) && results.length > 0) {
                const lat = parseFloat(results[0].lat);
                const lng = parseFloat(results[0].lon);
                if (!isNaN(lat) && !isNaN(lng)) {
                    setPickerCoords(lat, lng);
                    if (pickerMap) {
                        pickerMap.setView([lat, lng], 17);
                    }
                    showToast("Localização encontrada! Confira ou arraste o pino no mapa.");
                    return;
                }
            }
        }

        const fallbackQuery = `${street.replace(/,\s*\d+.*$/, "")}, ${cityName}, Paraná, Brasil`;
        const fallbackResp = await requisicaoComLimiteTempo(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(fallbackQuery)}`,
            { headers: { Accept: "application/json" } },
            NETWORK_TIMEOUT_MS
        );
        if (fallbackResp && fallbackResp.ok) {
            const fallbackResults = await fallbackResp.json();
            if (Array.isArray(fallbackResults) && fallbackResults.length > 0) {
                const lat = parseFloat(fallbackResults[0].lat);
                const lng = parseFloat(fallbackResults[0].lon);
                if (!isNaN(lat) && !isNaN(lng)) {
                    setPickerCoords(lat, lng);
                    if (pickerMap) {
                        pickerMap.setView([lat, lng], 16);
                    }
                    showToast("Rua encontrada! Arraste ou clique no mapa no ponto exato.");
                    return;
                }
            }
        }

        showToast("Endereço não encontrado automaticamente. Clique no mapa para marcar.");
    } catch (err) {
        console.warn("Erro ao buscar endereço:", err);
        showToast("Falha na busca do endereço. Clique direto no mapa.");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-magnifying-glass-location"></i> <span>Achar endereço no mapa</span>';
        }
    }
}

async function handleCreateStore(event) {
    event.preventDefault();
    ensureDomSupportElements();

    const cityId = document.getElementById("newStoreCity").value;
    const name = document.getElementById("newStoreName").value.trim();
    const ownerName = document.getElementById("newStoreOwner").value.trim();
    const rawDoc = formatDocumentInput(document.getElementById("newStoreDocument").value);
    const street = document.getElementById("newStoreAddress").value.trim();
    const numberEl = document.getElementById("newStoreNumber");
    const streetNumber = numberEl ? numberEl.value.trim() : "";
    const address = streetNumber && !street.includes(streetNumber) ? `${street}, ${streetNumber}` : street;
    const rawPhone = document.getElementById("newStoreWhatsapp").value.replace(/\D/g, "");
    const whatsapp = rawPhone ? (rawPhone.startsWith("55") ? rawPhone : "55" + rawPhone) : "";
    const lat = parseFloat(document.getElementById("newStoreLat").value);
    const lng = parseFloat(document.getElementById("newStoreLng").value);
    const planSelectEl = document.getElementById("newStorePlan");
    const rawPlanValue = planSelectEl ? planSelectEl.value : "free";
    if (!rawPlanValue) {
        showToast("Escolha um plano antes de salvar a loja.");
        return;
    }
    const chosenPlan = normalizePlanId(rawPlanValue);
    const accepted = document.getElementById("newStoreAcceptTerms").checked;

    if (!isValidCpfOrCnpjDigits(rawDoc)) {
        showToast("CPF ou CNPJ inválido. Confira os números digitados.");
        return;
    }

    if (rawPhone.length < 10) {
        showToast("Informe um WhatsApp válido com DDD para receber seu PIN.");
        return;
    }

    if (isNaN(lat) || isNaN(lng)) {
        showToast("Localize o endereço no mapa ou clique no ponto da loja.");
        return;
    }

    if (!accepted) {
        showToast("Marque a declaração de responsabilidade para continuar.");
        return;
    }

    const duplicate = findDuplicateStore(name, rawDoc, cityId);
    if (duplicate) {
        showToast("Já existe uma loja cadastrada com este nome ou CPF/CNPJ.");
        return;
    }

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para cadastrar a loja.");
        return;
    }

    const storePin = generateFourDigitPin();
    const createdAt = new Date().toISOString();
    const wantsPaid = getPlanConfig(chosenPlan).isPaid;
    const initialPlan = "free";
    const requestedPlan = wantsPaid ? chosenPlan : "free";

    const insertPayload = {
        city_id: cityId,
        name,
        owner_name: ownerName,
        document: rawDoc,
        store_pin: storePin,
        address,
        whatsapp,
        lat,
        lng,
        plan: initialPlan,
        requested_plan: requestedPlan,
        pending_activation: wantsPaid,
        created_at: createdAt
    };

    let { data, error } = await supabaseClient.from("stores").insert([insertPayload]).select().single();

    if (error && /requested_plan|pending_activation/i.test(error.message || "")) {
        const fallbackRes = await supabaseClient
            .from("stores")
            .insert([
                {
                    city_id: cityId,
                    name,
                    owner_name: ownerName,
                    document: rawDoc,
                    store_pin: storePin,
                    address,
                    whatsapp,
                    lat,
                    lng,
                    plan: initialPlan,
                    created_at: createdAt
                }
            ])
            .select()
            .single();
        data = fallbackRes.data;
        error = fallbackRes.error;
    }

    if (error) {
        console.error("Supabase stores insert error:", error);
        showToast(`Erro ao salvar loja: ${error.message}`);
        return;
    }

    const dbPlan = normalizePlanId(data.plan || initialPlan);
    const dbReqPlan = normalizePlanId(data.requested_plan || requestedPlan);
    const pendingActivation = Boolean(
        data.pending_activation !== undefined
            ? data.pending_activation
            : wantsPaid && dbPlan !== dbReqPlan
    );
    const effPlan = pendingActivation ? "free" : dbPlan;

    const newStore = {
        id: data.id,
        cityId: data.city_id || cityId,
        name: data.name,
        ownerName: data.owner_name || ownerName,
        document: data.document || rawDoc,
        storePin: String(data.store_pin || storePin),
        address: data.address || address,
        lat: Number(data.lat),
        lng: Number(data.lng),
        plan: dbPlan,
        requestedPlan: dbReqPlan,
        pendingActivation,
        featured: getPlanConfig(effPlan).canHighlight,
        whatsapp: data.whatsapp || whatsapp,
        distance: "",
        createdAt: data.created_at || createdAt,
        offers: []
    };

    storesData.unshift(newStore);
    unlockedStoreIds.add(String(newStore.id));
    saveCacheToStorage();
    updateAppUI();
    if (adminAuthenticated) {
        renderAdminStoresList();
    }

    lastGeocodedQuery = "";
    document.getElementById("storeForm").reset();
    document.getElementById("newStoreLat").value = "";
    document.getElementById("newStoreLng").value = "";
    if (pickerMarker && pickerMap) {
        pickerMap.removeLayer(pickerMarker);
        pickerMarker = null;
    }

    pendingNewStoreAfterPin = newStore;
    document.getElementById("createdStoreSummaryText").textContent =
        `A loja "${newStore.name}" foi salva. Guarde o PIN abaixo para publicar ou gerenciar ofertas.`;
    document.getElementById("createdStorePinValue").textContent = newStore.storePin;
    syncCreatedStorePixUI();
    document.getElementById("sendPinWhatsappLink").href = buildWhatsappPinUrl(
        newStore.whatsapp,
        newStore.name,
        newStore.storePin
    );

    const masterBoxEl = document.getElementById("createdStoreMasterActivationBox");
    const masterTitleEl = document.getElementById("createdStoreMasterTitle");
    const masterWaLinkEl = document.getElementById("requestMasterWhatsappLink");

    if (masterBoxEl) {
        if (pendingActivation) {
            const reqCfg = getPlanConfig(newStore.requestedPlan);
            if (masterTitleEl) {
                masterTitleEl.textContent = `Ativação Pendente • Plano ${reqCfg.shortLabel}`;
            }
            if (masterWaLinkEl) {
                masterWaLinkEl.href = buildActivationRequestWhatsappUrl(newStore);
            }
            masterBoxEl.classList.remove("hidden");
        } else {
            masterBoxEl.classList.add("hidden");
        }
    }

    switchMerchantTab("store");
    showToast(
        pendingActivation
            ? "Loja cadastrada! Solicite a ativação no WhatsApp e envie o comprovante."
            : "Loja cadastrada! Envie seu PIN no WhatsApp."
    );
}

function toDatetimeLocalInputValue(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    if (isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getDefaultEndDateFromValidity(startDate, validityLabel) {
    const base = new Date(startDate.getTime());
    const v = String(validityLabel || "").toLowerCase();
    if (v.includes("hoje")) {
        const endOfDay = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 23, 59, 0);
        return endOfDay > base ? endOfDay : new Date(base.getTime() + 24 * 3600 * 1000);
    }
    if (v.includes("fim de semana")) {
        return new Date(base.getTime() + 48 * 3600 * 1000);
    }
    return new Date(base.getTime() + 72 * 3600 * 1000);
}

function toggleScheduleCustomInputs() {
    const modeEl = document.getElementById("formScheduleMode");
    const boxEl = document.getElementById("scheduleCustomFields");
    const startsEl = document.getElementById("formStartsAt");
    const endsEl = document.getElementById("formEndsAt");
    const helperEl = document.getElementById("scheduleHelperText");
    const validityEl = document.getElementById("formValidity");

    const mode = modeEl ? modeEl.value : "now";
    const isScheduled = mode === "scheduled";

    if (boxEl) {
        boxEl.classList.toggle("hidden", !isScheduled);
    }

    if (isScheduled && startsEl && endsEl) {
        if (!startsEl.value) {
            startsEl.value = toDatetimeLocalInputValue(new Date());
        }
        const parsedStart = new Date(startsEl.value);
        const safeStart = isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
        if (!endsEl.value) {
            endsEl.value = toDatetimeLocalInputValue(
                getDefaultEndDateFromValidity(safeStart, validityEl ? validityEl.value : "Válido por 72h")
            );
        }
    }

    if (helperEl) {
        helperEl.textContent = isScheduled
            ? "A oferta ficará visível no aplicativo apenas dentro do período de início e fim escolhidos."
            : "A oferta entra no ar imediatamente e fica ativa conforme a validade escolhida (padrão 72h).";
    }
}

function applySchedulePresetFromValidity() {
    const modeEl = document.getElementById("formScheduleMode");
    const startsEl = document.getElementById("formStartsAt");
    const endsEl = document.getElementById("formEndsAt");
    const validityEl = document.getElementById("formValidity");

    if (!modeEl || modeEl.value !== "scheduled" || !endsEl || !validityEl) return;

    const parsedStart = startsEl && startsEl.value ? new Date(startsEl.value) : new Date();
    const safeStart = isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
    endsEl.value = toDatetimeLocalInputValue(getDefaultEndDateFromValidity(safeStart, validityEl.value));
}

function resolveOfferScheduleWindow(validityLabel) {
    const now = new Date();
    const modeEl = document.getElementById("formScheduleMode");
    const startsEl = document.getElementById("formStartsAt");
    const endsEl = document.getElementById("formEndsAt");
    const mode = modeEl ? modeEl.value : "now";

    if (mode === "scheduled") {
        const startDate = startsEl && startsEl.value ? new Date(startsEl.value) : null;
        const endDate = endsEl && endsEl.value ? new Date(endsEl.value) : null;

        if (!startDate || isNaN(startDate.getTime())) {
            return { error: "Informe a data e hora de início da oferta." };
        }
        if (!endDate || isNaN(endDate.getTime())) {
            return { error: "Informe a data e hora de término da oferta." };
        }
        if (endDate.getTime() <= startDate.getTime()) {
            return { error: "A data e hora de término deve ser posterior ao início." };
        }

        return {
            startsAtIso: startDate.toISOString(),
            expiresAtIso: endDate.toISOString()
        };
    }

    const defaultEnd = getDefaultEndDateFromValidity(now, validityLabel);
    return {
        startsAtIso: now.toISOString(),
        expiresAtIso: defaultEnd.toISOString()
    };
}

function isOfferVisibleNow(offer, nowMs = Date.now()) {
    if (!offer) return false;
    if (offer.startsAt) {
        const startMs = new Date(offer.startsAt).getTime();
        if (!isNaN(startMs) && nowMs < startMs) {
            return false;
        }
    }
    if (offer.expiresAt) {
        const expMs = new Date(offer.expiresAt).getTime();
        if (!isNaN(expMs) && nowMs > expMs) {
            return false;
        }
    }
    return true;
}

async function handlePublishOffer(event) {
    event.preventDefault();

    const storeId = document.getElementById("identifiedStoreId").value;
    const store = storesData.find((s) => String(s.id) === String(storeId));

    if (!store) {
        showToast("Identifique sua loja pelo CPF/CNPJ e PIN antes de publicar.");
        return;
    }

    if (!ensureStoreUnlockedWithPin(store, "publicar oferta")) {
        return;
    }

    const quota = evaluateOfferQuota(store);
    if (!quota.allowed) {
        showToast(quota.message);
        updateStoreLimitBanner();
        return;
    }

    const product = document.getElementById("formProduct").value.trim();
    const category = document.getElementById("formCategory").value;
    const unit = document.getElementById("formUnit").value;
    const oldPriceVal = document.getElementById("formOldPrice").value;
    const price = parseFloat(document.getElementById("formPrice").value);
    const validity = document.getElementById("formValidity").value;
    const allowHighlight = canStoreUseHighlight(store);
    const allowSchedule = canStoreUseSchedule(store);
    const featured = allowHighlight ? document.getElementById("formFeatured").checked : false;

    const schedSelectEl = document.getElementById("formScheduleMode");
    if (!allowSchedule && schedSelectEl && schedSelectEl.value === "scheduled") {
        schedSelectEl.value = "now";
        toggleScheduleCustomInputs();
    }

    if (!product || isNaN(price) || price <= 0) {
        showToast("Preencha o produto e um preço válido.");
        return;
    }

    const scheduleWindow = resolveOfferScheduleWindow(validity);
    if (scheduleWindow.error) {
        showToast(scheduleWindow.error);
        return;
    }

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para publicar a oferta.");
        return;
    }

    const oldPrice = oldPriceVal ? parseFloat(oldPriceVal) : null;
    const shortName = product.split(" ").slice(0, 2).join(" ");
    const createdAt = new Date().toISOString();

    const basePayload = {
        store_id: store.id,
        city_id: store.cityId || activeCityId || "centenario",
        category,
        product_name: product,
        old_price: oldPrice,
        price,
        unit,
        validity_label: validity,
        is_featured: featured,
        created_at: createdAt
    };

    const fullPayload = {
        ...basePayload,
        starts_at: scheduleWindow.startsAtIso,
        expires_at: scheduleWindow.expiresAtIso
    };

    async function insertOfferWithSchemaFallback(payloadObj) {
        let currentPayload = { ...payloadObj };
        let res = await supabaseClient.from("offers").insert([currentPayload]).select().single();

        for (let attempt = 0; attempt < 6 && res.error; attempt++) {
            const msg = String(res.error.message || "");
            const match = msg.match(/Could not find the '([^']+)' column of 'offers'/i);
            if (!match || !match[1]) break;
            const missingCol = match[1];
            if (!(missingCol in currentPayload)) break;
            delete currentPayload[missingCol];
            res = await supabaseClient.from("offers").insert([currentPayload]).select().single();
        }
        return res;
    }

    let { data, error } = await insertOfferWithSchemaFallback(fullPayload);

    if (error) {
        console.error("Supabase offers insert error:", error);
        showToast(`Erro ao publicar oferta: ${error.message}`);
        return;
    }

    const createdOffer = {
        id: data.id,
        category: data.category || category,
        product: data.product_name || product,
        shortName,
        oldPrice: data.old_price !== null && data.old_price !== undefined ? Number(data.old_price) : oldPrice,
        price: Number(data.price || price),
        unit: data.unit || unit,
        validity: data.validity_label || validity,
        featured: Boolean(data.is_featured !== undefined ? data.is_featured : featured),
        createdAt: data.created_at || createdAt,
        updatedAt: data.updated_at || null,
        startsAt: data.starts_at || scheduleWindow.startsAtIso,
        expiresAt: data.expires_at || scheduleWindow.expiresAtIso
    };

    store.offers.unshift(createdOffer);
    if (featured && allowHighlight) store.featured = true;
    saveCacheToStorage();

    if (store.cityId !== activeCityId) {
        activeCityId = store.cityId;
    }

    document.getElementById("productSuggestionsDropdown").classList.add("hidden");
    document.getElementById("offerForm").reset();
    document.getElementById("identifiedStoreId").value = store.id;
    const modeElReset = document.getElementById("formScheduleMode");
    if (modeElReset) modeElReset.value = "now";
    toggleScheduleCustomInputs();
    setIdentifiedMerchantStore(store);

    closeMerchantModal();
    updateAppUI();
    if (map) {
        map.flyTo([store.lat, store.lng], 16, { duration: 0.9 });
    }
    setTimeout(() => openStoreBottomSheet(store.id), 450);
    const willBeFuture = new Date(createdOffer.startsAt).getTime() > Date.now();
    showToast(
        willBeFuture
            ? `Oferta agendada para ${formatDateTimePtBR(createdOffer.startsAt)}!`
            : "Oferta publicada no mapa!"
    );
}

function openAdminModal() {
    ensureDomSupportElements();
    document.getElementById("adminModal").classList.remove("hidden");
    const recBox = document.getElementById("adminPinRecoveryBox");
    if (recBox) recBox.classList.add("hidden");
    if (adminAuthenticated) {
        syncAdminView();
    }
}

function closeAdminModal() {
    document.getElementById("adminModal").classList.add("hidden");
}

function verifyAdminPin() {
    const input = document.getElementById("adminPinInput").value.trim();
    const activePin = getActiveAdminPin();
    if (input === activePin) {
        adminAuthenticated = true;
        document.getElementById("adminPinInput").value = "";
        syncAdminView();
        showToast("Painel de gestão liberado!");
    } else {
        showToast("PIN administrativo incorreto.");
    }
}

function syncAdminView() {
    document.getElementById("adminLoginBox").classList.toggle("hidden", adminAuthenticated);
    document.getElementById("adminUnlockedBox").classList.toggle("hidden", !adminAuthenticated);
    if (adminAuthenticated) {
        const maskedEl = document.getElementById("adminCurrentPinMasked");
        if (maskedEl) {
            const cur = getActiveAdminPin();
            maskedEl.textContent = `${cur.slice(0, 2)}${"•".repeat(Math.max(2, cur.length - 2))}`;
        }
        renderAdminStoresList();
        loadAdminTelemetryStats();
    }
}

function toggleAdminPinRecovery() {
    const box = document.getElementById("adminPinRecoveryBox");
    if (!box) return;
    const willOpen = box.classList.contains("hidden");
    box.classList.toggle("hidden", !willOpen);
    if (willOpen) {
        prepareAdminPinWhatsappRecovery();
    }
}

function prepareAdminPinWhatsappRecovery() {
    const link = document.getElementById("adminRecoverWhatsappLink");
    if (!link) return;
    const currentPin = getActiveAdminPin();
    const text = encodeURIComponent(
        `🔐 *OnTáBaratto — Painel de Gestão*\n\nSeu PIN Administrativo atual é: *${currentPin}*\n\nGuarde este código em local seguro.`
    );
    link.href = `https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`;
}

function resetAdminPinWithPhone() {
    const phoneInput = document.getElementById("adminRecoveryPhoneInput");
    const newPinInput = document.getElementById("adminRecoveryNewPinInput");
    const rawPhone = String(phoneInput?.value || "").replace(/\D/g, "");
    const normalizedPhone = rawPhone.startsWith("55") ? rawPhone : (rawPhone ? `55${rawPhone}` : "");
    const newPin = String(newPinInput?.value || "").replace(/\D/g, "");

    if (!rawPhone) {
        showToast("Digite o WhatsApp administrativo (43999341218).");
        if (phoneInput) phoneInput.focus();
        return;
    }
    if (normalizedPhone !== SUPPORT_WHATSAPP && rawPhone !== "43999341218") {
        showToast("WhatsApp não confere com o número administrativo (43999341218).");
        return;
    }
    if (!/^\d{4,8}$/.test(newPin)) {
        showToast("Digite um novo PIN com 4 a 8 números.");
        if (newPinInput) newPinInput.focus();
        return;
    }

    setActiveAdminPin(newPin);
    if (phoneInput) phoneInput.value = "";
    if (newPinInput) newPinInput.value = "";
    const recBox = document.getElementById("adminPinRecoveryBox");
    if (recBox) recBox.classList.add("hidden");
    const pinInput = document.getElementById("adminPinInput");
    if (pinInput) pinInput.value = newPin;
    verifyAdminPin();
    showToast(`PIN atualizado para ${newPin} e painel liberado!`);
}

function saveCustomAdminPinFromPanel() {
    const input = document.getElementById("adminChangePinInput");
    const newPin = String(input?.value || "").replace(/\D/g, "");
    if (!/^\d{4,8}$/.test(newPin)) {
        showToast("Digite um PIN numérico de 4 a 8 dígitos.");
        return;
    }
    setActiveAdminPin(newPin);
    if (input) input.value = "";
    const maskedEl = document.getElementById("adminCurrentPinMasked");
    if (maskedEl) {
        maskedEl.textContent = `${newPin.slice(0, 2)}${"•".repeat(Math.max(2, newPin.length - 2))}`;
    }
    showToast("PIN Administrativo atualizado com sucesso!");
}

function renderAdminStoresList() {
    ensureDomSupportElements();
    const container = document.getElementById("adminStoresList");
    const pendingBox = document.getElementById("adminPendingActivationBox");
    const pendingList = document.getElementById("adminPendingActivationList");
    const pendingBadge = document.getElementById("adminPendingCountBadge");

    const pendingStores = storesData.filter((s) => isActivationPending(s));
    if (pendingBox && pendingList && pendingBadge) {
        pendingBadge.textContent = String(pendingStores.length);
        if (pendingStores.length === 0) {
            pendingBox.classList.add("hidden");
            pendingList.innerHTML = "";
        } else {
            pendingBox.classList.remove("hidden");
            pendingList.innerHTML = pendingStores
                .map((st) => {
                    const targetPlanId = normalizePlanId(st.requestedPlan || "master_2");
                    const reqCfg = getPlanConfig(targetPlanId);
                    const waHref = buildAdminStoreWhatsappUrl(st);
                    return `
                        <div class="rounded-xl bg-white border border-amber-200 p-2.5 flex items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="text-xs font-extrabold text-gray-900 truncate">${st.name}</div>
                                <div class="text-[11px] text-amber-900 font-semibold truncate">
                                    Solicitou: ${reqCfg.shortLabel} • PIN: <strong>${st.storePin || "—"}</strong>
                                </div>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <a href="${waHref}" target="_blank" rel="noopener noreferrer"
                                   class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition"
                                   title="Chamar lojista no WhatsApp">
                                    <i class="fa-brands fa-whatsapp"></i>
                                </a>
                                <button type="button" onclick="approveStorePlanActivation('${st.id}', '${targetPlanId}')"
                                        class="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold transition">
                                    Ativar
                                </button>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }
    }

    if (!storesData.length) {
        container.innerHTML = `<p class="text-xs text-gray-500 py-3">Nenhuma loja cadastrada ainda.</p>`;
        return;
    }

    container.innerHTML = storesData
        .map((st) => {
            const effPlan = getEffectivePlanForStore(st);
            const pending = isActivationPending(st);
            const reqCfg = getPlanConfig(st.requestedPlan || st.plan);
            const waHref = buildAdminStoreWhatsappUrl(st);
            const cycle = getPaidCycleInfo(st);
            const cycleBadge = cycle.isPaidPlan
                ? cycle.isExpired
                    ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-red-100 text-red-700">Vencido (${cycle.elapsedDays}d)</span>`
                    : cycle.isNearExpiry
                    ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Vence em ${cycle.remainingDays}d</span>`
                    : `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">Ciclo: ${cycle.remainingDays}d</span>`
                : "";
            const renewBtn = cycle.isPaidPlan
                ? `<button type="button" onclick="renewStorePlanCycle('${st.id}')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-emerald-800" title="Renovar ciclo de 30 dias a partir de hoje">Renovar 30d</button>`
                : "";

            return `
                <div class="py-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="font-bold text-gray-900 text-xs sm:text-sm truncate">${st.name}</div>
                        <div class="text-[11px] text-gray-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span>${(st.offers || []).length} oferta(s)</span>
                            <span>•</span>
                            <span class="font-bold text-gray-700">PIN: ${st.storePin || "—"}</span>
                            ${cycleBadge}
                            ${
                                pending
                                    ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Pendente: ${reqCfg.shortLabel}</span>`
                                    : ""
                            }
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        <a href="${waHref}" target="_blank" rel="noopener noreferrer"
                           class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center transition"
                           title="WhatsApp da loja">
                            <i class="fa-brands fa-whatsapp"></i>
                        </a>
                        <select onchange="adminChangeStorePlan('${st.id}', this.value)" class="rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs font-semibold">
                            <option value="free" ${effPlan === "free" && !pending ? "selected" : ""}>Free (90d)</option>
                            <option value="basico" ${effPlan === "basico" ? "selected" : ""}>Básico (05 • R$ 39,90)</option>
                            <option value="master_2" ${effPlan === "master_2" ? "selected" : ""}>Master 2 (10 • R$ 59,90)</option>
                            <option value="master_1" ${effPlan === "master_1" ? "selected" : ""}>Master 1 (15 • R$ 89,90)</option>
                        </select>
                        ${renewBtn}
                        <button type="button" onclick="adminDeleteStore('${st.id}')" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold" title="Excluir loja">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        })
        .join("");
}

async function approveStorePlanActivation(storeId, targetPlan) {
    const plan = normalizePlanId(targetPlan || "master_2");
    await adminChangeStorePlan(storeId, plan);
}

async function renewStorePlanCycle(storeId) {
    const store = storesData.find((s) => String(s.id) === String(storeId));
    if (!store) return;

    const effPlan = getEffectivePlanForStore(store);
    const cfg = getPlanConfig(effPlan);
    if (!cfg.isPaid) {
        showToast("Esta loja não está em plano mensal ativo.");
        return;
    }

    const nowIso = new Date().toISOString();
    if (supabaseClient) {
        let { error } = await supabaseClient
            .from("stores")
            .update({ plan_started_at: nowIso })
            .eq("id", store.id);
        if (error && /plan_started_at/i.test(error.message || "")) {
            const fallback = await supabaseClient
                .from("stores")
                .update({ created_at: nowIso })
                .eq("id", store.id);
            error = fallback.error;
        }
        if (error) {
            showToast(`Erro ao renovar ciclo: ${error.message}`);
            return;
        }
    }

    store.planStartedAt = nowIso;
    saveCacheToStorage();
    renderAdminStoresList();
    updateAppUI();
    if (String(identifiedMerchantStoreId) === String(store.id)) {
        setIdentifiedMerchantStore(store);
    }
    showToast(`Ciclo de 30 dias renovado para ${store.name}!`);
}

async function adminChangeStorePlan(storeId, newPlan) {
    const store = storesData.find((s) => String(s.id) === String(storeId));
    if (!store) return;

    const normalized = normalizePlanId(newPlan);
    const cfg = getPlanConfig(normalized);
    const nowIso = new Date().toISOString();
    const isPaid = cfg.isPaid;

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para alterar o plano.");
        return;
    }

    const fullUpdate = {
        plan: normalized,
        requested_plan: normalized,
        pending_activation: false,
        plan_started_at: isPaid ? nowIso : store.planStartedAt || store.createdAt || nowIso
    };

    let { error } = await supabaseClient.from("stores").update(fullUpdate).eq("id", store.id);
    if (error && /requested_plan|pending_activation|plan_started_at/i.test(error.message || "")) {
        const fallback = await supabaseClient.from("stores").update({ plan: normalized }).eq("id", store.id);
        error = fallback.error;
    }

    if (error) {
        console.error("Supabase plan update error:", error);
        showToast(`Erro ao atualizar plano: ${error.message}`);
        return;
    }

    store.plan = normalized;
    store.requestedPlan = normalized;
    store.pendingActivation = false;
    if (isPaid) {
        store.planStartedAt = nowIso;
    }
    store.featured = cfg.canHighlight;
    saveCacheToStorage();

    renderAdminStoresList();
    updateAppUI();
    if (String(identifiedMerchantStoreId) === String(store.id)) {
        setIdentifiedMerchantStore(store);
    }
    showToast(`Plano de ${store.name} atualizado para ${cfg.shortLabel}!`);
}

async function adminDeleteStore(storeId) {
    const store = storesData.find((s) => String(s.id) === String(storeId));
    if (!store) return;
    if (!confirm(`Excluir a loja "${store.name}" e todas as ofertas dela?`)) return;

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para excluir a loja.");
        return;
    }

    await supabaseClient.from("offers").delete().eq("store_id", store.id);
    const { error } = await supabaseClient.from("stores").delete().eq("id", store.id);
    if (error) {
        console.error("Supabase store delete error:", error);
        showToast(`Erro ao excluir loja: ${error.message}`);
        return;
    }

    storesData = storesData.filter((s) => String(s.id) !== String(storeId));
    unlockedStoreIds.delete(String(storeId));
    if (String(identifiedMerchantStoreId) === String(storeId)) {
        clearIdentifiedMerchant();
    }
    saveCacheToStorage();

    closeBottomSheet();
    renderAdminStoresList();
    updateAppUI();
    showToast("Loja removida!");
}

async function handleAddCity(event) {
    event.preventDefault();
    const name = document.getElementById("newCityName").value.trim();
    const lat = parseFloat(document.getElementById("newCityLat").value);
    const lng = parseFloat(document.getElementById("newCityLng").value);

    if (!name || isNaN(lat) || isNaN(lng)) {
        showToast("Preencha nome, latitude e longitude válidos.");
        return;
    }

    const id = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");

    if (!id || citiesData.some((c) => c.id === id)) {
        showToast("Cidade já existe ou nome inválido.");
        return;
    }

    if (!supabaseClient) {
        showToast("Sem conexão com o Supabase para adicionar cidade.");
        return;
    }

    const { error } = await supabaseClient.from("cities").insert([
        {
            id,
            name,
            lat,
            lng,
            zoom: 15,
            sort_order: citiesData.length + 1
        }
    ]);

    if (error) {
        console.error("Supabase cities insert error:", error);
        showToast(`Erro ao salvar cidade: ${error.message}`);
        return;
    }

    citiesData.push({ id, name, lat, lng, zoom: 15 });
    saveCacheToStorage();

    document.getElementById("newCityName").value = "";
    document.getElementById("newCityLat").value = "";
    document.getElementById("newCityLng").value = "";

    populateCitySelects(id);
    selectCity(id);
    showToast(`Cidade ${name} adicionada!`);
}

function showToast(message) {
    const toast = document.getElementById("toastNotification");
    document.getElementById("toastMessage").textContent = message;
    toast.classList.remove("opacity-0");
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
        toast.classList.add("opacity-0");
    }, 3000);
}


function selectPlanAndGoToRegister(planId) {
    if (typeof switchMerchantTab === "function") {
        switchMerchantTab("store");
    } else if (typeof openMerchantModal === "function") {
        openMerchantModal("store");
    }

    setTimeout(() => {
        const selectEl = document.getElementById("newStorePlan");
        if (selectEl) {
            selectEl.value = planId;
            selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (typeof updateSelectedPlanDescription === "function") {
            updateSelectedPlanDescription();
        }
        const nameInput = document.getElementById("newStoreName");
        if (nameInput) nameInput.focus();
    }, 100);
}
window.selectPlanAndGoToRegister = selectPlanAndGoToRegister;
