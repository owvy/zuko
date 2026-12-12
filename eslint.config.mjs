import { owvy } from '@owvy/eslint-config';

export default owvy({ react: true, tsconfigRootDir: import.meta.dirname, publicApi: ['src/index.tsx'] });
