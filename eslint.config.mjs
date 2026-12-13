import { owvy } from '@owvy/config/eslint';

export default owvy({ react: true, tsconfigRootDir: import.meta.dirname, publicApi: ['src/index.tsx'] });
