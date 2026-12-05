import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const AppState = {
treeHeight: 16, treeRadius: 6.5, treeParticlesCount: 4500,
snowCount: 1500, auroraSpeed: 0.4, isTreeSpinning: true, wishText: ""
};
class SceneCore {
constructor(containerId) {
this.container = document.getElementById(containerId);
this.scene = new THREE.Scene();
this.scene.fog = new THREE.FogExp2(0x020612, 0.018);
this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
this.camera.position.set(0, 8, 26);
this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
this.renderer.setSize(window.innerWidth, window.innerHeight);
this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
this.container.appendChild(this.renderer.domElement);
this.controls = new OrbitControls(this.camera, this.renderer.domElement);
this.controls.enableDamping = true;
this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
this.controls.minDistance = 8;
this.controls.maxDistance = 50;
this.controls.target.set(0, 7, 0);
this.clock = new THREE.Clock();
this.updatables = new Array();
window.addEventListener('resize', () => this.onResize());
}
registerModule(mod) {
if (mod.mesh) this.scene.add(mod.mesh);
if (typeof mod.update === 'function') this.updatables.push(mod);
}
onResize() {
this.camera.aspect = window.innerWidth / window.innerHeight;
this.camera.updateProjectionMatrix();
this.renderer.setSize(window.innerWidth, window.innerHeight);
}
start() {
const animate = () => {
requestAnimationFrame(animate);
const delta = this.clock.getDelta();
const elapsedTime = this.clock.getElapsedTime();
this.controls.update();
for (const mod of this.updatables) mod.update(elapsedTime, delta);
this.renderer.render(this.scene, this.camera);
};
animate();
}
}
class ParticleTreeModule {
constructor() {
this.mesh = new THREE.Group();
this.starScaleTarget = 1.0;
this.initTreeParticles();
this.initTopStar();
}
initTreeParticles() {
const count = AppState.treeParticlesCount;
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(count * 3);
const colors = new Float32Array(count * 3);
const phases = new Float32Array(count);
const palette = new Array(
new THREE.Color(0x00ff88), new THREE.Color(0x00cc66),
new THREE.Color(0xffd700), new THREE.Color(0xff3366), new THREE.Color(0xffffff)
);
for (let i = 0; i < count; i++) {
const ratio = i / count;
const y = ratio * AppState.treeHeight;
const radius = (1 - ratio) * AppState.treeRadius * (0.8 + Math.random() * 0.3);
const angle = i * 0.45 + Math.random() * 0.5;
positions.set(new Array(Math.cos(angle) * radius, y + 0.5, Math.sin(angle) * radius), i * 3);
const c = Math.random() > 0.2 ? palette.at(Math.floor(Math.random() * 2)) : palette.at(2 + Math.floor(Math.random() * 3));
colors.set(new Array(c.r, c.g, c.b), i * 3);
phases.fill(Math.random() * Math.PI * 2, i, i + 1);
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
this.material = new THREE.ShaderMaterial({
uniforms: { uTime: { value: 0 } },
vertexShader: 'attribute float aPhase; varying vec3 vColor; varying float vAlpha; uniform float uTime; void main() { vColor = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vAlpha = 0.6 + 0.4 * sin(uTime * 3.0 + aPhase); gl_PointSize = (35.0 / -mvPosition.z) * (0.8 + 0.4 * sin(uTime * 2.0 + aPhase)); gl_Position = projectionMatrix * mvPosition; }',
fragmentShader: 'varying vec3 vColor; varying float vAlpha; void main() { float dist = length(gl_PointCoord - vec2(0.5)); if (dist > 0.5) discard; float strength = pow(1.0 - (dist * 2.0), 1.5); gl_FragColor = vec4(vColor, strength * vAlpha); }',
transparent: true, vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending
});
this.treePoints = new THREE.Points(geometry, this.material);
this.mesh.add(this.treePoints);
}
initTopStar() {
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
const r = i % 2 === 0 ? 1.1 : 0.48;
const a = (i * Math.PI) / 5 + Math.PI / 2;
if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
}
starShape.closePath();
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08 });
starGeo.center();
this.starMat = new THREE.MeshBasicMaterial({ color: 0xffe666 });
this.star = new THREE.Mesh(starGeo, this.starMat);
this.star.position.set(0, AppState.treeHeight + 1.0, 0);
this.mesh.add(this.star);
}
activateWishStar() {
this.starMat.color.setHex(0xffffff);
this.starScaleTarget = 1.45;
const glowGeo = new THREE.SphereGeometry(1.6, 16, 16);
const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending });
this.star.add(new THREE.Mesh(glowGeo, glowMat));
}
update(elapsedTime, delta) {
this.material.uniforms.uTime.value = elapsedTime;
if (AppState.isTreeSpinning) this.treePoints.rotation.y += delta * 0.25;
this.star.rotation.y -= delta * 1.2;
this.star.position.y = AppState.treeHeight + 1.0 + Math.sin(elapsedTime * 2) * 0.15;
this.star.scale.lerp(new THREE.Vector3(this.starScaleTarget, this.starScaleTarget, this.starScaleTarget), 0.05);
}
}
class AuroraModule {
constructor() {
const geometry = new THREE.CylinderGeometry(65, 65, 35, 64, 1, true, Math.PI * 0.6, Math.PI * 0.8);
this.material = new THREE.ShaderMaterial({
uniforms: { uTime: { value: 0 } },
vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
fragmentShader: 'uniform float uTime; varying vec2 vUv; float wave(vec2 p) { return sin(p.x * 6.0 + uTime) * 0.5 + sin(p.x * 13.0 - uTime * 1.5) * 0.25 + cos(p.x * 22.0 + uTime * 0.8) * 0.125; } void main() { float w = wave(vUv); float band = smoothstep(0.1, 0.5, vUv.y + w * 0.15) * (1.0 - smoothstep(0.5, 0.95, vUv.y)); float edgeFade = smoothstep(0.0, 0.2, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x)); vec3 greenColor = vec3(0.0, 0.95, 0.6); vec3 purpleColor = vec3(0.45, 0.1, 0.85); vec3 finalColor = mix(greenColor, purpleColor, smoothstep(0.3, 0.8, vUv.y + w * 0.1)); float alpha = band * edgeFade * (0.35 + 0.2 * sin(vUv.x * 15.0 + uTime * 2.0)); gl_FragColor = vec4(finalColor, alpha); }',
transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
});
this.mesh = new THREE.Mesh(geometry, this.material);
this.mesh.position.set(0, 22, -10);
}
update(elapsedTime) {
this.material.uniforms.uTime.value = elapsedTime * AppState.auroraSpeed;
}
}
class SnowSystemModule {
constructor() {
this.mesh = new THREE.Group();
this.initGround();
this.initFallingSnow();
}
initGround() {
const groundGeo = new THREE.PlaneGeometry(160, 160, 64, 64);
groundGeo.rotateX(-Math.PI / 2);
const pos = groundGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
const x = pos.getX(i), z = pos.getZ(i);
if (Math.sqrt(x * x + z * z) > 8) pos.setY(i, (Math.sin(x * 0.1) * Math.cos(z * 0.1)) * 1.5);
}
groundGeo.computeVertexNormals();
this.mesh.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0xddeeff, roughness: 0.85, metalness: 0.1 })));
const treeLight = new THREE.PointLight(0x00ffaa, 2.5, 25);
treeLight.position.set(0, 3, 0);
this.mesh.add(new THREE.AmbientLight(0x223355, 1.5), treeLight);
}
initFallingSnow() {
const count = AppState.snowCount;
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(count * 3);
this.velocities = new Float32Array(count);
for (let i = 0; i < count; i++) {
positions.set(new Array((Math.random() - 0.5) * 80, Math.random() * 40, (Math.random() - 0.5) * 80), i * 3);
this.velocities.fill(1.5 + Math.random() * 2.5, i, i + 1);
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
this.snowParticles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.75 }));
this.mesh.add(this.snowParticles);
}
update(elapsedTime, delta) {
const attr = this.snowParticles.geometry.attributes.position;
for (let i = 0; i < AppState.snowCount; i++) {
let y = attr.getY(i) - this.velocities.at(i) * delta;
let x = attr.getX(i) + Math.sin(elapsedTime + i) * 0.01;
if (y < 0) y = 40;
attr.setXY(i, x, y);
}
attr.needsUpdate = true;
}
}
class AudioModule {
constructor() {
this.ctx = null; this.isPlaying = false; this.timer = null; this.noteIndex = 0;
this.toggleBtn = document.getElementById('music-toggle');
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, REST: 0 };
this.melody = new Array(
new Array(N.D4, 1), new Array(N.G4, 1), new Array(N.G4, 0.5), new Array(N.A4, 0.5), new Array(N.G4, 0.5), new Array(N.F4, 0.5), new Array(N.E4, 1), new Array(N.E4, 1),
new Array(N.E4, 1), new Array(N.A4, 1), new Array(N.A4, 0.5), new Array(N.B4, 0.5), new Array(N.A4, 0.5), new Array(N.G4, 0.5), new Array(N.F4, 1), new Array(N.D4, 1),
new Array(N.D4, 1), new Array(N.B4, 1), new Array(N.B4, 0.5), new Array(N.C5, 0.5), new Array(N.B4, 0.5), new Array(N.A4, 0.5), new Array(N.G4, 1), new Array(N.E4, 1),
new Array(N.D4, 0.5), new Array(N.D4, 0.5), new Array(N.E4, 1), new Array(N.A4, 1), new Array(N.F4, 1), new Array(N.G4, 2), new Array(N.REST, 1)
);
this.toggleBtn.addEventListener('click', () => this.toggle());
}
initContext() {
if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
if (this.ctx.state === 'suspended') this.ctx.resume();
}
playMusicBoxNote(freq, durationSec) {
if (!freq || !this.ctx) return;
const now = this.ctx.currentTime;
const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now);
const overtone = this.ctx.createOscillator(), overtoneGain = this.ctx.createGain();
overtone.type = 'triangle'; overtone.frequency.setValueAtTime(freq * 2, now);
gain.gain.setValueAtTime(0.001, now);
gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 1.8);
overtoneGain.gain.setValueAtTime(0.001, now);
overtoneGain.gain.exponentialRampToValueAtTime(0.03, now + 0.01);
overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
osc.connect(gain); overtone.connect(overtoneGain);
gain.connect(this.ctx.destination); overtoneGain.connect(this.ctx.destination);
osc.start(now); overtone.start(now);
osc.stop(now + durationSec * 1.8); overtone.stop(now + 0.35);
}
start() {
if (this.isPlaying) return;
this.initContext(); this.isPlaying = true; this.toggleBtn.textContent = "🎵";
this.scheduleNextNote();
}
scheduleNextNote() {
if (!this.isPlaying) return;
const note = this.melody.at(this.noteIndex);
const durationMs = note.at(1) * 460;
this.playMusicBoxNote(note.at(0), durationMs / 1000);
this.noteIndex = (this.noteIndex + 1) % this.melody.length;
this.timer = setTimeout(() => this.scheduleNextNote(), durationMs);
}
stop() { this.isPlaying = false; this.toggleBtn.textContent = "🔇"; clearTimeout(this.timer); }
toggle() { if (this.isPlaying) this.stop(); else this.start(); }
}
class HeartBurstModule {
constructor() {
this.mesh = new THREE.Group();
this.bursts = new Array();
this.heartTexture = this.createHeartTexture();
}
createHeartTexture() {
const canvas = document.createElement('canvas');
canvas.width = 64; canvas.height = 64;
const ctx = canvas.getContext('2d');
ctx.save(); ctx.translate(32, 32); ctx.beginPath();
for (let t = 0; t <= Math.PI * 2; t += 0.05) {
const x = 16 * Math.pow(Math.sin(t), 3) * 1.6;
const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 1.6;
if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
}
ctx.closePath();
const grad = ctx.createRadialGradient(0, -4, 2, 0, 0, 28);
grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
grad.addColorStop(0.5, 'rgba(255, 105, 180, 0.9)');
grad.addColorStop(1, 'rgba(255, 20, 100, 0)');
ctx.fillStyle = grad; ctx.fill(); ctx.restore();
return new THREE.CanvasTexture(canvas);
}
triggerBurst(originPos, count = 140) {
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(count * 3);
const colors = new Float32Array(count * 3);
const velocities = new Array();
const palette = new Array(new THREE.Color(0xff4d88), new THREE.Color(0xff85a2), new THREE.Color(0xffd700), new THREE.Color(0xff1a66));
for (let i = 0; i < count; i++) {
positions.set(new Array(originPos.x, originPos.y, originPos.z), i * 3);
const c = palette.at(Math.floor(Math.random() * palette.length));
colors.set(new Array(c.r, c.g, c.b), i * 3);
const theta = Math.random() * Math.PI * 2;
const phi = Math.acos((Math.random() * 2) - 1);
const speed = 3.5 + Math.random() * 7.5;
velocities.push(new THREE.Vector3(
Math.sin(phi) * Math.cos(theta) * speed,
Math.abs(Math.cos(phi)) * speed * 1.1 + 1.5,
Math.sin(phi) * Math.sin(theta) * speed
));
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
const material = new THREE.PointsMaterial({
size: 1.15, map: this.heartTexture, vertexColors: true,
transparent: true, opacity: 1.0, depthWrite: false, blending: THREE.AdditiveBlending
});
const points = new THREE.Points(geometry, material);
this.mesh.add(points);
this.bursts.push({ points, velocities, age: 0, maxAge: 3.2 });
}
update(elapsedTime, delta) {
for (let b = this.bursts.length - 1; b >= 0; b--) {
const burst = this.bursts.at(b);
burst.age += delta;
if (burst.age >= burst.maxAge) {
this.mesh.remove(burst.points);
burst.points.geometry.dispose();
burst.points.material.dispose();
this.bursts.splice(b, 1);
continue;
}
const attr = burst.points.geometry.attributes.position;
for (let i = 0; i < burst.velocities.length; i++) {
const v = burst.velocities.at(i);
v.multiplyScalar(0.965);
v.y -= 1.8 * delta;
attr.setXYZ(i, attr.getX(i) + v.x * delta, attr.getY(i) + v.y * delta, attr.getZ(i) + v.z * delta);
}
attr.needsUpdate = true;
const lifeRatio = burst.age / burst.maxAge;
burst.points.material.opacity = lifeRatio < 0.5 ? 1.0 : 1.0 - (lifeRatio - 0.5) * 2;
}
}
}
class InteractionManager {
constructor(sceneCore, modules) {
this.core = sceneCore; this.modules = modules; this.step = 1;
this.overlay = document.getElementById('modal-overlay');
this.titleEl = document.getElementById('modal-title');
this.hintEl = document.getElementById('modal-hint');
this.choiceGroup = document.getElementById('choice-group');
this.btnYes = document.getElementById('btn-yes');
this.btnNo = document.getElementById('btn-no');
this.wishBox = document.getElementById('wish-input-box');
this.wishInput = document.getElementById('wish-input');
this.btnSendWish = document.getElementById('btn-send-wish');
this.starLabel = document.getElementById('star-wish-label');
this.meteorProgress = 0; this.isMeteorFlying = false;
this.bindUIEvents();
}
bindUIEvents() {
const dodgeAction = () => {
const randomX = (Math.random() - 0.5) * 160;
const randomY = (Math.random() - 0.5) * 90;
this.btnNo.style.transform = 'translate(' + randomX + 'px, ' + randomY + 'px)';
if (this.step === 1) this.hintEl.textContent = "不給妳點 😝";
else if (this.step === 2) this.hintEl.textContent = "讓我去嘛 🥺";
};
this.btnNo.addEventListener('click', dodgeAction);
this.btnNo.addEventListener('mouseover', dodgeAction);
this.btnYes.addEventListener('click', () => {
if (this.modules.audio && !this.modules.audio.isPlaying) this.modules.audio.start();
if (this.step === 1) {
this.step = 2;
this.titleEl.textContent = "是否願意讓我去妳家過夜？🏠✨";
this.hintEl.textContent = "";
this.btnNo.style.transform = "translate(0, 0)";
} else if (this.step === 2) {
this.step = 3;
this.titleEl.textContent = "太好了！許下我們的聖誕願望吧 🌠";
this.hintEl.textContent = "";
this.choiceGroup.style.display = "none";
this.wishBox.style.display = "flex";
this.wishInput.focus();
}
});
this.btnSendWish.addEventListener('click', () => this.launchWishMeteor());
this.wishInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') this.launchWishMeteor(); });
}
launchWishMeteor() {
AppState.wishText = this.wishInput.value.trim() || "永遠幸福快樂 ✨";
this.step = 4;
this.overlay.style.opacity = "0";
setTimeout(() => { this.overlay.style.display = "none"; }, 400);
this.createMeteorMesh();
this.isMeteorFlying = true;
this.meteorProgress = 0;
}
createMeteorMesh() {
this.meteorGroup = new THREE.Group();
const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending }));
this.meteorGroup.add(core, halo);
this.trailCount = 60;
const trailGeo = new THREE.BufferGeometry();
const trailPos = new Float32Array(this.trailCount * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
this.trailPoints = new THREE.Points(trailGeo, new THREE.PointsMaterial({ color: 0xffe666, size: 0.4, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }));
this.core.scene.add(this.trailPoints);
this.startPos = new THREE.Vector3(-12, 3, 18);
this.controlPos = new THREE.Vector3(10, 14, 10);
this.endPos = new THREE.Vector3(0, AppState.treeHeight + 1.0, 0);
for (let i = 0; i < this.trailCount; i++) {
trailPos.set(new Array(this.startPos.x, this.startPos.y, this.startPos.z), i * 3);
}
this.meteorGroup.position.copy(this.startPos);
this.core.scene.add(this.meteorGroup);
}
update(elapsedTime, delta) {
if (this.isMeteorFlying) {
this.meteorProgress += delta * 0.55;
const t = Math.min(this.meteorProgress, 1);
const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const p0 = this.startPos, p1 = this.controlPos, p2 = this.endPos;
const x = (1 - easeT) * (1 - easeT) * p0.x + 2 * (1 - easeT) * easeT * p1.x + easeT * easeT * p2.x;
const y = (1 - easeT) * (1 - easeT) * p0.y + 2 * (1 - easeT) * easeT * p1.y + easeT * easeT * p2.y;
const z = (1 - easeT) * (1 - easeT) * p0.z + 2 * (1 - easeT) * easeT * p1.z + easeT * easeT * p2.z;
this.meteorGroup.position.set(x, y, z);
const attr = this.trailPoints.geometry.attributes.position;
for (let i = this.trailCount - 1; i > 0; i--) {
attr.setXYZ(i,
attr.getX(i - 1) + (Math.random() - 0.5) * 0.08,
attr.getY(i - 1) + (Math.random() - 0.5) * 0.08,
attr.getZ(i - 1) + (Math.random() - 0.5) * 0.08
);
}
attr.setXYZ(0, x, y, z);
attr.needsUpdate = true;
if (t >= 1) {
this.isMeteorFlying = false;
this.core.scene.remove(this.meteorGroup);
this.core.scene.remove(this.trailPoints);
this.modules.tree.activateWishStar();
if (this.modules.hearts) this.modules.hearts.triggerBurst(this.endPos, 160);
this.starLabel.textContent = '★ ' + AppState.wishText + ' ★';
this.starLabel.style.opacity = "1";
}
}
if (this.step === 4 && !this.isMeteorFlying) {
const starWorldPos = new THREE.Vector3();
this.modules.tree.star.getWorldPosition(starWorldPos);
starWorldPos.project(this.core.camera);
this.starLabel.style.left = ((starWorldPos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
this.starLabel.style.top = ((-(starWorldPos.y * 0.5) + 0.5) * window.innerHeight) + 'px';
}
}
}
const app = new SceneCore('canvas-container');
const treeModule = new ParticleTreeModule();
const auroraModule = new AuroraModule();
const snowModule = new SnowSystemModule();
const audioModule = new AudioModule();
const heartModule = new HeartBurstModule();
app.registerModule(treeModule);
app.registerModule(auroraModule);
app.registerModule(snowModule);
app.registerModule(heartModule);
const interaction = new InteractionManager(app, {
tree: treeModule, aurora: auroraModule, snow: snowModule, audio: audioModule, hearts: heartModule
});
app.registerModule(interaction);
app.start();
