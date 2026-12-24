/* Loaded into LibreOffice only. A document can name pictures or files to load, which would let a
 * stranger use this server to reach other machines, or read its files. No network, no secrets. */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <errno.h>
#include <sys/socket.h>

int connect(int fd, const struct sockaddr *addr, socklen_t len) {
    static int (*real)(int, const struct sockaddr *, socklen_t);
    if (!real) real = dlsym(RTLD_NEXT, "connect");
    if (addr && addr->sa_family != AF_UNIX) { errno = ENETUNREACH; return -1; }
    return real(fd, addr, len);
}

ssize_t sendto(int fd, const void *buf, size_t n, int flags, const struct sockaddr *addr, socklen_t len) {
    static ssize_t (*real)(int, const void *, size_t, int, const struct sockaddr *, socklen_t);
    if (!real) real = dlsym(RTLD_NEXT, "sendto");
    if (addr && addr->sa_family != AF_UNIX) { errno = ENETUNREACH; return -1; }
    return real(fd, buf, n, flags, addr, len);
}
