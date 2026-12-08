#!/usr/bin/env bash
# 补回 runtime/web 运行需要、但不在 git 里的 node_modules（.gitignore 的 node_modules/ 把它们排除了）：
#   runtime/web/node_modules、runtime/web/apps/web/node_modules、runtime/web/apps/web/.next/node_modules
#   （最后这个是 Turbopack 给外部模块建的带哈希的符号链接，例如 @opentelemetry/api-6ec0324a2d0bd38c）
# 来源：上游官方镜像 ghcr.io/formbricks/formbricks:5.4.11 的 linux/amd64 版本里的 Next standalone 产物
#   （/home/nextjs），按 digest 钉住，每一层都校验 sha256；用 skopeo 下载，不需要 docker。
# 上游镜像是 Alpine（musl），sharp 只带 musl 版；这里的 Bun 是 glibc 版，所以再从 npm 取 glibc 版 sharp
#   （@img/sharp-linux-x64 0.35.5 与 @img/sharp-libvips-linux-x64 1.3.4，校验 npm 的 sha512）。
# 结果只写进 runtime/web/ 下的这几个 node_modules，仍被 .gitignore 排除，不进 git。在 acdev build 之前运行。
# FORMBRICKS_IMAGE_DIR：可选，镜像下载目录（保留下来，下次不用再下载）；默认用临时目录，用完删除。
set -euo pipefail

IMAGE=ghcr.io/formbricks/formbricks
INDEX_DIGEST=sha256:000165c0c71051f17c9ff92ce4a5c46c90754bd63ca24d1ac752f4b5d6e093f0   # 5.4.11
AMD64_DIGEST=sha256:bd1ef36173b007f3b3cb943fef0e62abd35100e3b19502b3a54e698b9706cbde   # 其中 linux/amd64
NPM_PKGS=(
  "@img/sharp-linux-x64 https://registry.npmjs.org/@img/sharp-linux-x64/-/sharp-linux-x64-0.35.5.tgz sha512-SxFtLTeJInhAA9Q836kux2vZNeOBQEx658qvbboZScr0wIARym3IcGmW7KpVD5sbVg0Ojy+udFQdayYIZyoNog=="
  "@img/sharp-libvips-linux-x64 https://registry.npmjs.org/@img/sharp-libvips-linux-x64/-/sharp-libvips-linux-x64-1.3.4.tgz sha512-GJ//SSXbnwSDes02umB3nDJLFcQzw8a18V8fyhqr6tV515tOEMdImjjxj1AoafMRz56F3PHgftnj1QEKSU1zkw=="
)
DIRS=(node_modules apps/web/node_modules apps/web/.next/node_modules)

root=$(cd "$(dirname "$0")/.." && pwd)
web=$root/runtime/web
stamp=$web/node_modules/.formbricks-web-modules
want="$AMD64_DIGEST $(printf '%s\n' "${NPM_PKGS[@]}" | sha256sum | cut -c1-64)"
if [ "$(cat "$stamp" 2>/dev/null)" = "$want" ] && [ -d "$web/apps/web/.next/node_modules" ]; then
  echo "fetch-web-modules: runtime/web 的 node_modules 已经是 ${AMD64_DIGEST:0:19}，跳过"
  exit 0
fi
command -v skopeo >/dev/null || { echo "fetch-web-modules: 需要 skopeo（Ubuntu: apt-get install skopeo）" >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
img=${FORMBRICKS_IMAGE_DIR:-$work/image}
mkdir -p "$img"
sha() { sha256sum "$1" | cut -c1-64; }

if [ "$(sha "$img/manifest.json" 2>/dev/null)" != "${AMD64_DIGEST#sha256:}" ]; then
  rm -rf "$img" && mkdir -p "$img"
  # 镜像按 digest 钉住，下面还会逐层校验 sha256，不依赖签名策略；自带 policy，不用系统的 /etc/containers/policy.json
  echo '{"default":[{"type":"insecureAcceptAnything"}]}' > "$work/policy.json"
  skopeo --policy "$work/policy.json" copy --override-os linux --override-arch amd64 "docker://$IMAGE@$INDEX_DIGEST" "dir:$img"
fi
[ "$(sha "$img/manifest.json")" = "${AMD64_DIGEST#sha256:}" ] || { echo "fetch-web-modules: manifest 不是 $AMD64_DIGEST" >&2; exit 1; }

stage=$work/stage
mkdir -p "$stage"
re='^home/nextjs/(apps/web/(\.next/)?)?node_modules/'
python3 -c 'import json,sys; [print(l["digest"]) for l in json.load(open(sys.argv[1]))["layers"]]' "$img/manifest.json" |
while read -r digest; do
  blob=$img/${digest#sha256:}
  [ "$(sha "$blob")" = "${digest#sha256:}" ] || { echo "fetch-web-modules: 层 $digest 校验失败" >&2; exit 1; }
  names=$(tar -tzf "$blob")
  grep -qE "$re" <<<"$names" || continue
  if grep -E "$re" <<<"$names" | grep -q '/\.wh\.'; then
    echo "fetch-web-modules: 层 $digest 在 node_modules 里有删除标记，这个脚本不处理" >&2; exit 1
  fi
  # 只解这一层里实际有的那几个 node_modules（tar 遇到不存在的模式会报错）
  mapfile -t pats < <(grep -oE "${re:1}" <<<"$names" | sort -u | sed 's|$|*|')
  tar -xzf "$blob" -C "$stage" --no-same-owner --wildcards "${pats[@]}"
done

for entry in "${NPM_PKGS[@]}"; do
  read -r name url integrity <<<"$entry"
  curl -fsSL "$url" -o "$work/pkg.tgz"
  [ "sha512-$(python3 -c 'import base64,hashlib,sys; print(base64.b64encode(hashlib.sha512(open(sys.argv[1], "rb").read()).digest()).decode())' "$work/pkg.tgz")" = "$integrity" ] ||
    { echo "fetch-web-modules: $name 的 sha512 不对" >&2; exit 1; }
  mkdir -p "$stage/home/nextjs/node_modules/$name"
  tar -xzf "$work/pkg.tgz" -C "$stage/home/nextjs/node_modules/$name" --no-same-owner --strip-components=1
done

[ -L "$stage/home/nextjs/apps/web/.next/node_modules/@opentelemetry/api-6ec0324a2d0bd38c" ] ||
  { echo "fetch-web-modules: 镜像里没有 .next/node_modules 的外部模块链接" >&2; exit 1; }
for d in "${DIRS[@]}"; do
  rm -rf "${web:?}/$d"
  [ -d "$stage/home/nextjs/$d" ] && mv "$stage/home/nextjs/$d" "$web/$d"
done
echo "$want" > "$stamp"
echo "fetch-web-modules: 已从 $IMAGE@${AMD64_DIGEST:0:19} 补回 runtime/web 的 node_modules（$(find "$web/node_modules" -type f | wc -l) 个文件）"
