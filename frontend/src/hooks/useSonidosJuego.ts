'use client';

/**
 * Hook de sonidos para el juego de dominó.
 * Usa Web Audio API para generar sonidos sintéticos sin archivos externos.
 * Basado en los sonidos característicos de las mesas de dominó dominicanas:
 * - Golpe de ficha sobre la mesa (madera)
 * - "Boudé" (paso)
 * - Victoria / Capicúa
 * - Tranque
 */

export function useSonidosJuego() {
  const audioCtx = typeof window !== 'undefined' ? new (window.AudioContext || (window as any).webkitAudioContext)() : null;

  function playNoise(buffer: AudioBuffer, duration: number, volume: number = 0.3) {
    if (!audioCtx) return;
    const source = audioCtx.createBufferSource();
    const gainNode = audioCtx.createGain();
    source.buffer = buffer;
    gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    source.start();
  }

  function createNoiseBuffer(): AudioBuffer | null {
    if (!audioCtx) return null;
    const bufferSize = audioCtx.sampleRate * 0.5;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  const noiseBuffer = typeof window !== 'undefined' ? createNoiseBuffer() : null;

  /** Sonido de colocar una ficha sobre la mesa de madera */
  function sonidoColocarFicha() {
    if (!audioCtx) return;
    
    // Golpe seco de madera (frequencia baja rápida)
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, audioCtx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
    
    // Ruido de impacto (madera sobre madera)
    if (noiseBuffer) {
      playNoise(noiseBuffer, 0.05, 0.15);
    }
  }

  /** Sonido de "Boudé" (pasar turno) */
  function sonidoBoude() {
    if (!audioCtx) return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(200, audioCtx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  }

  /** Sonido de victoria (capicúa o dominó) */
  function sonidoVictoria() {
    if (!audioCtx) return;
    
    // Secuencia de notas ascendente (alegría)
    const notas = [523, 659, 784, 1047]; // Do, Mi, Sol, Do alto
    notas.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.1);
      
      gain.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.1);
      gain.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + i * 0.1 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + i * 0.1 + 0.3);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + i * 0.1);
      osc.stop(audioCtx.currentTime + i * 0.1 + 0.3);
    });
  }

  /** Sonido de tranque (cierre de mesa) */
  function sonidoTranque() {
    if (!audioCtx) return;
    
    // Golpe grave de cierre
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.3);
    
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  }

  /** Sonido de advertencia (poco tiempo) */
  function sonidoTick() {
    if (!audioCtx) return;
    
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  }

  return {
    sonidoColocarFicha,
    sonidoBoude,
    sonidoVictoria,
    sonidoTranque,
    sonidoTick,
  };
}
