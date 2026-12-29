import * as THREE from 'three';
import {
  clearVrmFromIndexedDb,
  DEFAULT_APPEARANCE,
  loadAvatarAppearance,
  loadVrmFromIndexedDb,
  saveAvatarAppearance,
  saveVrmToIndexedDb,
  type AvatarAppearance,
  type AvatarPose,
} from './storage';
import {
  createStylizedAnimeAvatar,
  type StylizedAnimeAvatar,
} from './stylizedAvatar';
import { loadVrmAvatarFromBuffer, type LoadedVrmAvatar } from './vrmLoader';

export interface AvatarStatusEvent {
  appearance: AvatarAppearance;
  pose: AvatarPose;
  vrmReady: boolean;
  message: string | null;
}

export class AvatarRig {
  readonly group: THREE.Group;

  private appearance: AvatarAppearance;
  private manualPose: AvatarPose = 'idle';
  private stylized: StylizedAnimeAvatar;
  private vrmAvatar: LoadedVrmAvatar | null = null;
  private outlinesEnabled = true;
  private statusMessage: string | null = null;
  private readonly onChange: (event: AvatarStatusEvent) => void;

  constructor(onChange: (event: AvatarStatusEvent) => void) {
    this.onChange = onChange;
    this.group = new THREE.Group();
    this.group.name = 'CakralokaAvatarRig';

    this.appearance = loadAvatarAppearance();
    this.stylized = createStylizedAnimeAvatar(this.appearance);
    this.group.add(this.stylized.group);

    void this.restoreSavedVrmIfAny();
  }

  getAppearance(): AvatarAppearance {
    return { ...this.appearance };
  }

  getPose(): AvatarPose {
    return this.manualPose;
  }

  getStatus(): AvatarStatusEvent {
    return {
      appearance: this.getAppearance(),
      pose: this.manualPose,
      vrmReady: this.vrmAvatar !== null,
      message: this.statusMessage,
    };
  }

  setPose(pose: AvatarPose): void {
    this.manualPose = pose;
    this.emit();
  }

  updateAppearance(patch: Partial<AvatarAppearance>): void {
    this.appearance = { ...this.appearance, ...patch };
    if (this.appearance.mode === 'vrm' && !this.vrmAvatar) {
      this.appearance.mode = 'default-stylized';
    }
    this.stylized.applyAppearance(this.appearance);
    this.syncVisibility();
    saveAvatarAppearance(this.appearance);
    this.emit();
  }

  async uploadVrmFile(file: File): Promise<boolean> {
    if (!file.name.toLowerCase().endsWith('.vrm')) {
      this.statusMessage = 'Gunakan file karakter berformat .vrm (ekspor VRoid Studio).';
      this.emit();
      return false;
    }

    if (file.size > 30 * 1024 * 1024) {
      this.statusMessage = 'Ukuran file melebihi 30 MB. Kompres .vrm agar tetap ringan di HP.';
      this.emit();
      return false;
    }

    this.statusMessage = `Memuat model ${file.name}...`;
    this.emit();

    try {
      const buffer = await file.arrayBuffer();
      const loaded = await loadVrmAvatarFromBuffer(buffer);
      this.replaceVrm(loaded);
      await saveVrmToIndexedDb(file.name, buffer);

      this.appearance = {
        ...this.appearance,
        mode: 'vrm',
        vrmFileName: file.name,
      };
      saveAvatarAppearance(this.appearance);
      this.syncVisibility();
      this.statusMessage = `Model ${file.name} aktif & tersimpan lokal!`;
      this.emit();
      return true;
    } catch (err) {
      this.statusMessage =
        err instanceof Error
          ? err.message
          : 'Gagal membaca file .vrm. Coba ekspor ulang dari VRoid Studio.';
      this.emit();
      return false;
    }
  }

  async removeSavedVrm(): Promise<void> {
    await clearVrmFromIndexedDb();
    if (this.vrmAvatar) {
      this.group.remove(this.vrmAvatar.group);
      this.vrmAvatar.dispose();
      this.vrmAvatar = null;
    }
    this.appearance = {
      ...this.appearance,
      mode: 'default-stylized',
      vrmFileName: null,
    };
    saveAvatarAppearance(this.appearance);
    this.syncVisibility();
    this.statusMessage = 'Kembali menggunakan Avatar Stylized Bawaan.';
    this.emit();
  }

  resetDefaultStyle(): void {
    this.appearance = {
      ...DEFAULT_APPEARANCE,
      mode: this.vrmAvatar ? this.appearance.mode : 'default-stylized',
      vrmFileName: this.appearance.vrmFileName,
    };
    this.stylized.applyAppearance(this.appearance);
    saveAvatarAppearance(this.appearance);
    this.statusMessage = 'Gaya warna dikembalikan ke standar Cakraloka.';
    this.emit();
  }

  setOutlinesEnabled(enabled: boolean): void {
    this.outlinesEnabled = enabled;
    this.stylized.group.traverse((n) => {
      if (n.userData.isAnimeOutline) {
        n.visible = enabled;
      }
    });
  }

  update(
    dt: number,
    elapsed: number,
    isMoving: boolean,
    speedRatio: number,
    camera: THREE.Camera,
    reduceMotion: boolean,
  ): void {
    const activePose: AvatarPose = isMoving ? 'walk' : this.manualPose;
    if (this.appearance.mode === 'vrm' && this.vrmAvatar) {
      this.vrmAvatar.update(dt, elapsed, activePose, speedRatio, camera, reduceMotion);
    } else {
      this.stylized.update(
        dt,
        elapsed,
        activePose,
        speedRatio,
        camera.position,
        reduceMotion,
      );
    }
  }

  dispose(): void {
    this.stylized.dispose();
    if (this.vrmAvatar) {
      this.vrmAvatar.dispose();
      this.vrmAvatar = null;
    }
  }

  private replaceVrm(next: LoadedVrmAvatar): void {
    if (this.vrmAvatar) {
      this.group.remove(this.vrmAvatar.group);
      this.vrmAvatar.dispose();
    }
    this.vrmAvatar = next;
    this.group.add(next.group);
  }

  private syncVisibility(): void {
    const useVrm = this.appearance.mode === 'vrm' && this.vrmAvatar !== null;
    this.stylized.group.visible = !useVrm;
    if (this.vrmAvatar) {
      this.vrmAvatar.group.visible = useVrm;
    }
    this.setOutlinesEnabled(this.outlinesEnabled);
  }

  private async restoreSavedVrmIfAny(): Promise<void> {
    const record = await loadVrmFromIndexedDb();
    if (!record) {
      if (this.appearance.mode === 'vrm') {
        this.appearance.mode = 'default-stylized';
        this.appearance.vrmFileName = null;
        saveAvatarAppearance(this.appearance);
      }
      this.syncVisibility();
      this.emit();
      return;
    }

    try {
      const loaded = await loadVrmAvatarFromBuffer(record.buffer);
      this.replaceVrm(loaded);
      this.appearance.vrmFileName = record.name;
      this.syncVisibility();
      this.emit();
    } catch {
      this.appearance.mode = 'default-stylized';
      this.syncVisibility();
      this.emit();
    }
  }

  private emit(): void {
    this.onChange(this.getStatus());
  }
}
