/**
 * Auxiliar com timeout curto (3 segundos) para evitar bloqueio e net::ERR_CONNECTION_TIMED_OUT.
 * Disponibiliza fetchComTimeout e comTimeout no escopo global.
 */
async function fetchComTimeout(url, opcoes = {}, limiteMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), limiteMs);
  try {
    const resposta = await fetch(url, { ...opcoes, signal: controller.signal });
    return resposta;
  } catch (erro) {
    console.warn("Falha ou timeout na chamada de rede:", url, erro);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function comTimeout(promessa, limiteMs = 3000, valorPadrao = null) {
  let timerId = null;
  try {
    return await Promise.race([
      Promise.resolve(promessa),
      new Promise((resolve) => {
        timerId = setTimeout(() => resolve(valorPadrao), limiteMs);
      })
    ]);
  } catch (erro) {
    console.warn("Falha ou timeout numa operação assíncrona:", erro);
    return valorPadrao;
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

window.fetchComTimeout = fetchComTimeout;
window.comTimeout = comTimeout;
