{pkgs}: {
  deps = [
    pkgs.util-linux
    pkgs.jq
    pkgs.psmisc
    pkgs.lsof
    pkgs.postgresql
  ];
}
