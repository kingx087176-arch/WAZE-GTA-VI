import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Line,
  Polyline,
  Circle,
  Polygon,
  G,
} from 'react-native-svg';
import {
  Siren,
  AlertTriangle,
  Construction,
  Car,
  Camera,
  CornerUpLeft,
  CornerUpRight,
  ArrowUp,
  Flag,
  ThumbsUp,
  X,
} from 'lucide-react-native';

const { width: W, height: H } = Dimensions.get('window');

const PINK = '#ff2e97';
const CYAN = '#00f0ff';
const ORANGE = '#ff9a3c';
const PURPLE = '#1a0b33';
const BG = '#0b0418';

// Rota em coordenadas relativas (0 a 1)
const ROUTE = [
  [0.15, 0.85],
  [0.15, 0.62],
  [0.45, 0.62],
  [0.45, 0.4],
  [0.78, 0.4],
  [0.78, 0.17],
];

const GRID_X = [0.0, 0.15, 0.3, 0.45, 0.62, 0.78, 0.92];
const GRID_Y = [0.0, 0.12, 0.22, 0.4, 0.52, 0.62, 0.75, 0.85, 1.0];

const ALERT_TYPES = {
  police: { label: 'Polícia', color: CYAN, Icon: Siren },
  accident: { label: 'Acidente', color: PINK, Icon: AlertTriangle },
  traffic: { label: 'Trânsito', color: ORANGE, Icon: Car },
  works: { label: 'Obras', color: '#ffe14a', Icon: Construction },
  radar: { label: 'Radar', color: '#b266ff', Icon: Camera },
};

const INITIAL_ALERTS = [
  { id: 1, type: 'police', fx: 0.15, fy: 0.7, votes: 3 },
  { id: 2, type: 'traffic', fx: 0.3, fy: 0.62, votes: 5 },
  { id: 3, type: 'accident', fx: 0.45, fy: 0.5, votes: 8 },
  { id: 4, type: 'radar', fx: 0.62, fy: 0.4, votes: 2 },
  { id: 5, type: 'works', fx: 0.78, fy: 0.28, votes: 4 },
  { id: 6, type: 'police', fx: 0.3, fy: 0.22, votes: 1 },
];

const pts = ROUTE.map(([x, y]) => ({ x: x * W, y: y * H }));
const segLens = pts.slice(1).map((p, i) =>
  Math.hypot(p.x - pts[i].x, p.y - pts[i].y)
);
const TOTAL = segLens.reduce((a, b) => a + b, 0);

function locate(d) {
  let rest = d;
  for (let i = 0; i < segLens.length; i++) {
    if (rest <= segLens[i] || i === segLens.length - 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const t = Math.min(rest / segLens[i], 1);
      const ang = (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        ang,
        seg: i,
        toVertex: segLens[i] - rest,
      };
    }
    rest -= segLens[i];
  }
  return { x: pts[0].x, y: pts[0].y, ang: 0, seg: 0, toVertex: 0 };
}

function turnAt(seg) {
  // curva no fim do segmento "seg"
  if (seg >= pts.length - 2) return 'end';
  const a = pts[seg];
  const b = pts[seg + 1];
  const c = pts[seg + 2];
  const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  return cross > 0 ? 'right' : 'left';
}

export default function App() {
  const [dist, setDist] = useState(0);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => {
      setDist((d) => (d + TOTAL / 1400 > TOTAL ? 0 : d + TOTAL / 1400));
      setTick((t) => t + 1);
    }, 50);
    return () => clearInterval(id);
  }, [paused]);

  const car = locate(dist);
  const turn = turnAt(car.seg);
  const meters = Math.max(0, Math.round(car.toVertex * 0.9));
  const remainingKm = (((TOTAL - dist) * 0.9) / 1000).toFixed(1);
  const etaMin = Math.max(1, Math.round(((TOTAL - dist) / TOTAL) * 12));
  const speed = 48 + Math.round(Math.sin(tick / 12) * 9);
  const pulse = 14 + Math.abs(Math.sin(tick / 8)) * 10;

  // alerta próximo (à frente, até 110 px)
  const nearby = useMemo(() => {
    let best = null;
    let bestD = 110;
    alerts.forEach((a) => {
      const d = Math.hypot(a.fx * W - car.x, a.fy * H - car.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    });
    return best ? { alert: best, meters: Math.round(bestD * 0.9) } : null;
  }, [alerts, car.x, car.y]);

  const report = (type) => {
    setAlerts((prev) => [
      ...prev,
      {
        id: Date.now(),
        type,
        fx: car.x / W,
        fy: car.y / H,
        votes: 1,
      },
    ]);
  };

  const confirmAlert = (id) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, votes: a.votes + 1 } : a))
    );
  };

  const removeAlert = (id) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    setSelected(null);
  };

  const sel = alerts.find((a) => a.id === selected);
  const routePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');

  const TurnIcon =
    turn === 'right' ? CornerUpRight : turn === 'left' ? CornerUpLeft : Flag;
  const turnText =
    turn === 'end'
      ? 'Chegando ao destino'
      : turn === 'right'
      ? 'Vire à direita'
      : 'Vire à esquerda';

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* MAPA */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2b0a4d" />
            <Stop offset="0.5" stopColor="#12062a" />
            <Stop offset="1" stopColor={BG} />
          </LinearGradient>
          <LinearGradient id="sea" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#04283a" />
            <Stop offset="1" stopColor="#0a4a66" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width={W} height={H} fill="url(#sky)" />

        {/* Oceano */}
        <Rect
          x={0.92 * W}
          y="0"
          width={W * 0.08}
          height={H}
          fill="url(#sea)"
        />
        <Line
          x1={0.92 * W}
          y1="0"
          x2={0.92 * W}
          y2={H}
          stroke={CYAN}
          strokeWidth="2"
          opacity="0.7"
        />

        {/* Quarteirões */}
        {GRID_X.slice(0, -1).map((gx, i) =>
          GRID_Y.slice(0, -1).map((gy, j) => {
            const x = gx * W + 7;
            const y = gy * H + 7;
            const w = (GRID_X[i + 1] - gx) * W - 14;
            const h = (GRID_Y[j + 1] - gy) * H - 14;
            const neon = (i + j) % 3 === 0 ? PINK : (i + j) % 3 === 1 ? CYAN : '#8a4dff';
            return (
              <Rect
                key={`b${i}-${j}`}
                x={x}
                y={y}
                width={w}
                height={h}
                rx="4"
                fill={PURPLE}
                stroke={neon}
                strokeOpacity="0.35"
                strokeWidth="1"
              />
            );
          })
        )}

        {/* Ruas (linha central tracejada) */}
        {GRID_X.map((gx, i) => (
          <Line
            key={`vx${i}`}
            x1={gx * W}
            y1="0"
            x2={gx * W}
            y2={H}
            stroke="#ff9a3c"
            strokeOpacity="0.25"
            strokeDasharray="6,8"
            strokeWidth="1"
          />
        ))}
        {GRID_Y.map((gy, i) => (
          <Line
            key={`hy${i}`}
            x1="0"
            y1={gy * H}
            x2={W}
            y2={gy * H}
            stroke="#ff9a3c"
            strokeOpacity="0.25"
            strokeDasharray="6,8"
            strokeWidth="1"
          />
        ))}

        {/* Rota com brilho neon */}
        <Polyline
          points={routePoints}
          fill="none"
          stroke={PINK}
          strokeOpacity="0.2"
          strokeWidth="18"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Polyline
          points={routePoints}
          fill="none"
          stroke={PINK}
          strokeOpacity="0.55"
          strokeWidth="9"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Polyline
          points={routePoints}
          fill="none"
          stroke="#ffd1ec"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Destino */}
        <Circle
          cx={pts[pts.length - 1].x}
          cy={pts[pts.length - 1].y}
          r={pulse}
          fill={CYAN}
          opacity="0.25"
        />
        <Circle
          cx={pts[pts.length - 1].x}
          cy={pts[pts.length - 1].y}
          r="7"
          fill={CYAN}
        />

        {/* Carro */}
        <G transform={`translate(${car.x} ${car.y}) rotate(${car.ang})`}>
          <Circle r="22" fill={CYAN} opacity="0.18" />
          <Polygon
            points="0,-15 11,13 0,7 -11,13"
            fill={CYAN}
            stroke="#ffffff"
            strokeWidth="2"
          />
        </G>
      </Svg>

      {/* ALERTAS (marcadores) */}
      {alerts.map((a) => {
        const t = ALERT_TYPES[a.type];
        const Icon = t.Icon;
        return (
          <TouchableOpacity
            key={a.id}
            activeOpacity={0.8}
            onPress={() => setSelected(a.id)}
            style={[
              styles.marker,
              {
                left: a.fx * W - 18,
                top: a.fy * H - 18,
                borderColor: t.color,
                shadowColor: t.color,
              },
            ]}
          >
            <Icon size={18} color={t.color} />
          </TouchableOpacity>
        );
      })}

      {/* BANNER SUPERIOR */}
      <View style={styles.topWrap} pointerEvents="box-none">
        <View style={styles.turnCard}>
          <TurnIcon size={38} color={CYAN} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.turnMeters}>
              {turn === 'end' ? `${meters} m` : `Em ${meters} m`}
            </Text>
            <Text style={styles.turnText}>{turnText}</Text>
          </View>
          <Text style={styles.brand}>VICE NAV</Text>
        </View>

        {nearby && (
          <View
            style={[
              styles.warn,
              { borderColor: ALERT_TYPES[nearby.alert.type].color },
            ]}
          >
            <AlertTriangle size={18} color={ALERT_TYPES[nearby.alert.type].color} />
            <Text style={styles.warnText}>
              {ALERT_TYPES[nearby.alert.type].label} à frente · {nearby.meters} m
            </Text>
          </View>
        )}
      </View>

      {/* CARD DO ALERTA SELECIONADO */}
      {sel && (
        <View
          style={[styles.selCard, { borderColor: ALERT_TYPES[sel.type].color }]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.selTitle, { color: ALERT_TYPES[sel.type].color }]}
            >
              {ALERT_TYPES[sel.type].label}
            </Text>
            <Text style={styles.selSub}>{sel.votes} motoristas confirmaram</Text>
          </View>
          <TouchableOpacity
            style={styles.selBtn}
            onPress={() => confirmAlert(sel.id)}
          >
            <ThumbsUp size={18} color={CYAN} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selBtn}
            onPress={() => removeAlert(sel.id)}
          >
            <Text style={styles.gone}>Sumiu</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.selBtn}
            onPress={() => setSelected(null)}
          >
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* PAINEL INFERIOR */}
      <View style={styles.bottom}>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{speed}</Text>
            <Text style={styles.statLabel}>km/h</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{etaMin} min</Text>
            <Text style={styles.statLabel}>chegada</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{remainingKm} km</Text>
            <Text style={styles.statLabel}>restante</Text>
          </View>
          <TouchableOpacity
            style={styles.pauseBtn}
            onPress={() => setPaused((p) => !p)}
          >
            <Text style={styles.pauseText}>{paused ? 'GO' : 'II'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.reportTitle}>Reportar aqui</Text>
        <View style={styles.reportRow}>
          {Object.keys(ALERT_TYPES).map((k) => {
            const t = ALERT_TYPES[k];
            const Icon = t.Icon;
            return (
              <TouchableOpacity
                key={k}
                style={[styles.reportBtn, { borderColor: t.color }]}
                onPress={() => report(k)}
              >
                <Icon size={20} color={t.color} />
                <Text style={[styles.reportLabel, { color: t.color }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const TOP = Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 8 : 50;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  marker: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11,4,24,0.92)',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowOpacity: 1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  topWrap: {
    position: 'absolute',
    top: TOP,
    left: 12,
    right: 12,
  },
  turnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11,4,24,0.94)',
    borderColor: PINK,
    borderWidth: 2,
    borderRadius: 16,
    padding: 12,
  },
  turnMeters: { color: '#fff', fontSize: 22, fontWeight: '800' },
  turnText: { color: '#cbb6ff', fontSize: 14, marginTop: 2 },
  brand: {
    color: PINK,
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 2,
    textShadowColor: PINK,
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 0 },
  },
  warn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(11,4,24,0.94)',
    borderWidth: 2,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  warnText: { color: '#fff', marginLeft: 8, fontWeight: '700' },
  selCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 214,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11,4,24,0.96)',
    borderWidth: 2,
    borderRadius: 16,
    padding: 12,
  },
  selTitle: { fontSize: 18, fontWeight: '800' },
  selSub: { color: '#cbb6ff', fontSize: 12, marginTop: 2 },
  selBtn: {
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gone: { color: '#fff', fontWeight: '700', fontSize: 12 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11,4,24,0.96)',
    borderTopWidth: 2,
    borderTopColor: CYAN,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 14,
    paddingBottom: 22,
  },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1 },
  statValue: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    textShadowColor: CYAN,
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
  statLabel: { color: '#9d86d6', fontSize: 11, marginTop: 1 },
  pauseBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: PINK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseText: { color: PINK, fontWeight: '900' },
  reportTitle: {
    color: '#cbb6ff',
    fontSize: 12,
    marginTop: 12,
    marginBottom: 8,
    letterSpacing: 1,
  },
  reportRow: { flexDirection: 'row', justifyContent: 'space-between' },
  reportBtn: {
    flex: 1,
    marginHorizontal: 3,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  reportLabel: { fontSize: 10, marginTop: 3, fontWeight: '700' },
});
