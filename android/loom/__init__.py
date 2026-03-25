# Symlink or copy of the loom package for Android builds.
# Buildozer packages everything under source.dir, so we need the
# loom package accessible from android/.
#
# During build, either:
# 1. Copy the loom/ package into android/loom/ before running buildozer
# 2. Or use the build script (android/build.sh) which handles this
