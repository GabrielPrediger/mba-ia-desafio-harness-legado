/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'g8-web-sem-importar-api',
      severity: 'error',
      comment: 'G8: nada em web/ importa arquivos de api/ (inclusive tipos)',
      from: {},
      to: { path: '^\\.\\./api/' },
    },
    {
      name: 'g9-sem-import-circular',
      severity: 'error',
      comment: 'G9: nenhum import circular em web/src/',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
}
