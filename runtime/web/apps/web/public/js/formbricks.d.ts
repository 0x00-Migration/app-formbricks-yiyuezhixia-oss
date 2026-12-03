import { TConfigInput, TLegacyConfigInput } from './types/config.js';
import { TTrackProperties } from './types/survey.js';
declare const formbricks: {
    /** @deprecated Use setup() instead. This method will be removed in a future version */
    init: (initConfig: TLegacyConfigInput) => Promise<void>;
    setup: (setupConfig: TConfigInput) => Promise<void>;
    setEmail: (email: string) => Promise<void>;
    setAttribute: (key: string, value: string) => Promise<void>;
    setAttributes: (attributes: Record<string, string>) => Promise<void>;
    setLanguage: (language: string) => Promise<void>;
    setUserId: (userId: string) => Promise<void>;
    track: (code: string, properties?: TTrackProperties) => Promise<void>;
    logout: () => Promise<void>;
    registerRouteChange: () => Promise<void>;
    setNonce: (nonce: string | undefined) => void;
};
type TFormbricks = typeof formbricks;
export type { TFormbricks };
export default formbricks;
//# sourceMappingURL=index.d.ts.map