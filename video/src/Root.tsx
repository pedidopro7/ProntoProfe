import { Composition, Folder } from "remotion";
import { VslHorizontal } from "./vsl/Horizontal";
import { VslVertical } from "./vsl/Vertical";
import type { AudioProps } from "./vsl/components";
import { FPS, H_TOTAL_SECONDS, V_TOTAL_SECONDS } from "./vsl/config";

/**
 * Props editáveis no Studio:
 * - voiceoverFile: locução definitiva (ex.: "audio/locucao-horizontal.mp3"). Vazio = prévia sem locução.
 * - musicFile / musicVolume: trilha aprovada, mantida abaixo da voz.
 * - footageVolume: som ambiente da filmagem de abertura.
 */
const defaults: AudioProps = {
  voiceoverFile: "",
  musicFile: "",
  musicVolume: 0.12,
  footageVolume: 0.35,
  showCaptions: true,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Folder name="ProntoProfe">
      <Composition
        id="VSL-Horizontal"
        component={VslHorizontal}
        durationInFrames={Math.round(H_TOTAL_SECONDS * FPS)}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaults}
      />
      <Composition
        id="VSL-Previa-15s"
        component={VslHorizontal}
        durationInFrames={15 * FPS}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaults}
      />
      <Composition
        id="VSL-Vertical-30s"
        component={VslVertical}
        durationInFrames={V_TOTAL_SECONDS * FPS}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ ...defaults, voiceoverFile: "" }}
      />
    </Folder>
  );
};
