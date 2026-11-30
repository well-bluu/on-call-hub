param([string[]]$Folders)
# Darker text colours so text meets contrast rules. Order matters.
$pairs = @(
  @('text-green-700', 'text-green-800'),
  @('text-green-600', 'text-green-700'),
  @('text-slate-400', 'text-slate-600'),
  @('text-slate-500', 'text-slate-600'),
  @('text-neutral-400', 'text-neutral-600'),
  @('text-[#FD950F]', 'text-[#B45309]'),
  @('text-[#1FAA59]', 'text-[#15803D]'),
  @('text-[#1A9E3A]', 'text-[#15803D]'),
  @('text-[#003FA799]', 'text-[#003FA7]')
)
$files = Get-ChildItem $Folders -Recurse -File -Include *.tsx
foreach ($f in $files) {
  $text = [IO.File]::ReadAllText($f.FullName)
  $new = $text
  foreach ($p in $pairs) { $new = $new.Replace($p[0], $p[1]) }
  if ($new -ne $text) {
    [IO.File]::WriteAllText($f.FullName, $new)
    "changed: $($f.FullName)"
  }
}

