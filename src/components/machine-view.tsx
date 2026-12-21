import { requireOptionalNativeModule } from 'expo';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { memo, useEffect, useState } from 'react';
import { Image, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { createRenderer } from './machine-renderer';

// Older development builds can still display the artwork until reinstalled.
const Surface =
  Platform.OS === 'web' || requireOptionalNativeModule('ExpoGL')
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- loading ExpoGL eagerly breaks older clients
      (require('expo-gl') as typeof import('expo-gl')).GLView
    : null;
const webProps =
  Platform.OS === 'web'
    ? { webglContextAttributes: { preserveDrawingBuffer: true, antialias: true } }
    : {};
const turn = 2 * Math.PI;
const rest = 0.068;
const clamp = (x: number, max: number) => Math.min(max, Math.max(-max, x));

function createOrbit() {
  let height = 300;
  let renderer: ReturnType<typeof createRenderer> | undefined;
  let yaw = 0,
    pitch = rest,
    speed = 0,
    lastX = 0,
    lastTime = 0,
    startPitch = rest;
  let locked = false,
    reduced = false,
    frame = 0;
  const sensitivity = () => turn / Math.min(300, height * 0.74);
  const draw = () => renderer?.draw(yaw, pitch, reduced ? 0 : speed);
  function stop() {
    cancelAnimationFrame(frame);
    speed = 0;
  }
  function coast() {
    if (locked) return;
    let previous = Date.now();
    if (reduced || previous - lastTime > 95 || Math.abs(speed) < 0.002) speed = 0;
    // Integrate exponential friction independent of the display refresh rate.
    function tick() {
      const now = Date.now(),
        dt = Math.min(50, now - previous);
      previous = now;
      const decay = Math.exp(-dt / 290);
      yaw = (yaw + speed * 290 * (1 - decay)) % turn;
      speed *= decay;
      pitch = rest + (pitch - rest) * Math.exp(-dt / 105);
      if (Math.abs(speed) < 0.00018) speed = 0;
      if (Math.abs(pitch - rest) < 0.001) pitch = rest;
      draw();
      if (speed || pitch !== rest) frame = requestAnimationFrame(tick);
    }
    tick();
  }
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => !locked && !!renderer,
    onPanResponderGrant: () => {
      stop();
      lastX = 0;
      startPitch = pitch;
      lastTime = Date.now();
      draw();
    },
    onPanResponderMove: (_, g) => {
      if (locked) return;
      const now = Date.now(),
        dt = Math.max(8, now - lastTime);
      const delta = (g.dx - lastX) * sensitivity();
      yaw = (yaw + delta) % turn;
      if (!reduced) pitch = rest + clamp(startPitch - rest + (g.dy / height) * 0.72, 0.16);
      speed = speed * Math.exp(-dt / 38) + clamp(delta / dt, 0.019) * (1 - Math.exp(-dt / 38));
      lastTime = now;
      lastX = g.dx;
      draw();
    },
    onPanResponderRelease: coast,
    onPanResponderTerminate: () => {
      stop();
      coast();
    },
  });
  return {
    pan,
    configure(frozen: boolean, reduce: boolean, size: number) {
      height = size;
      locked = frozen;
      reduced = reduce;
      if (locked || reduced) {
        stop();
        pitch = rest;
      }
      draw();
    },
    attach(gl: ExpoWebGLRenderingContext) {
      renderer?.dispose();
      renderer = createRenderer(gl);
      draw();
    },
    redraw: draw,
    step(direction: number) {
      if (locked) return;
      stop();
      yaw += (direction * turn) / 8;
      draw();
    },
    dispose() {
      stop();
      renderer?.dispose();
      renderer = undefined;
    },
  };
}
export const MachineView = memo(function MachineView({
  height,
  locked,
}: {
  height: number;
  locked: boolean;
}) {
  const reduced = useReducedMotion();
  const [orbit] = useState(createOrbit);
  const [ready, setReady] = useState(false);
  useEffect(() => () => orbit.dispose(), [orbit]);
  useEffect(() => orbit.configure(locked, reduced, height), [orbit, locked, reduced, height]);
  return (
    <View
      {...orbit.pan.panHandlers}
      style={{ height, width: '100%', touchAction: 'none', alignItems: 'center' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Rotate gacha machine"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => orbit.step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={() => requestAnimationFrame(orbit.redraw)}
    >
      {!ready && (
        <Image
          source={require('../../assets/images/gacha.png')}
          fadeDuration={0}
          style={{ height, width: (height * 968) / 1625 }}
        />
      )}
      {Surface && (
        <Surface
          {...webProps}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          onContextCreate={(gl) => {
            try {
              orbit.attach(gl);
              setReady(true);
              requestAnimationFrame(orbit.redraw);
            } catch (error) {
              console.warn('Gacha rendering failed', error);
              setReady(false);
            }
          }}
        />
      )}
    </View>
  );
});
