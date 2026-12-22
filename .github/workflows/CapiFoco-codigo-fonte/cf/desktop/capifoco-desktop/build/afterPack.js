// Depois de empacotar: coloca o ícone e o nome do CapiFoco no CapiFoco.exe
// (o electron-builder não mexe no .exe porque "signAndEditExecutable" está desligado).
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const mod = async (n) => { const m = await import(n); return m.default && !m.NtExecutable && !m.Resource ? m.default : m; };
  const ResEdit = await mod('resedit');
  const PE = await mod('pe-library');

  const name = ctx.packager.appInfo.productFilename;
  const exePath = path.join(ctx.appOutDir, name + '.exe');
  const version = ctx.packager.appInfo.version;
  const icoPath = path.join(__dirname, 'icon.ico');

  const exe = PE.NtExecutable.from(fs.readFileSync(exePath));
  const res = PE.NtExecutableResource.from(exe);

  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, lang, ico.icons.map((i) => i.data));

  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const [a, b, c] = version.split('.').map((n) => parseInt(n, 10) || 0);
  vi.setFileVersion(a, b, c, 0, 1033);
  vi.setProductVersion(a, b, c, 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'CapiFoco',
    ProductName: 'CapiFoco',
    CompanyName: 'Douglas Santos Godoi',
    OriginalFilename: name + '.exe',
    InternalName: 'CapiFoco',
    LegalCopyright: 'Douglas Santos Godoi',
  });
  vi.outputToResourceEntries(res.entries);

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • ícone e nome aplicados em', name + '.exe');
};
