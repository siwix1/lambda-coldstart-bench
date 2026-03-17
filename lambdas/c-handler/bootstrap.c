#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <sys/socket.h>
#include <netdb.h>
#include <unistd.h>

#define BUF_SIZE 4096

static char host[256];
static char port[16];
static char buf[BUF_SIZE];
static char response[BUF_SIZE];

static int http_request(const char *method, const char *path,
                        const char *body, int body_len,
                        char *out, int out_size, char **req_id) {
    struct addrinfo hints = {0}, *res;
    hints.ai_family = AF_INET;
    hints.ai_socktype = SOCK_STREAM;

    if (getaddrinfo(host, port, &hints, &res) != 0) return -1;

    int fd = socket(res->ai_family, res->ai_socktype, res->ai_protocol);
    if (fd < 0) { freeaddrinfo(res); return -1; }

    if (connect(fd, res->ai_addr, res->ai_addrlen) < 0) {
        close(fd);
        freeaddrinfo(res);
        return -1;
    }
    freeaddrinfo(res);

    char req[BUF_SIZE];
    int req_len;
    if (body && body_len > 0) {
        req_len = snprintf(req, sizeof(req),
            "%s %s HTTP/1.1\r\n"
            "Host: %s:%s\r\n"
            "Content-Type: application/json\r\n"
            "Content-Length: %d\r\n"
            "\r\n"
            "%s",
            method, path, host, port, body_len, body);
    } else {
        req_len = snprintf(req, sizeof(req),
            "%s %s HTTP/1.1\r\n"
            "Host: %s:%s\r\n"
            "\r\n",
            method, path, host, port);
    }

    send(fd, req, req_len, 0);

    int total = 0, n;
    while ((n = recv(fd, out + total, out_size - total - 1, 0)) > 0) {
        total += n;
        /* Check if we've received the full response */
        out[total] = '\0';
        char *header_end = strstr(out, "\r\n\r\n");
        if (header_end) {
            /* Look for Content-Length */
            char *cl = strcasestr(out, "Content-Length:");
            if (cl && cl < header_end) {
                int content_len = atoi(cl + 15);
                int body_start = (header_end + 4) - out;
                if (total - body_start >= content_len) break;
            } else {
                /* No content-length, for GET /next we rely on connection close or chunked */
                /* Lambda Runtime API uses Content-Length, so this is a fallback */
                break;
            }
        }
    }
    close(fd);
    out[total] = '\0';

    /* Extract request ID from Lambda-Runtime-Aws-Request-Id header */
    if (req_id) {
        *req_id = NULL;
        char *id_header = strcasestr(out, "Lambda-Runtime-Aws-Request-Id:");
        if (id_header) {
            id_header += 30;
            while (*id_header == ' ') id_header++;
            char *end = strstr(id_header, "\r\n");
            if (end) {
                static char id_buf[128];
                int len = end - id_header;
                if (len > 127) len = 127;
                memcpy(id_buf, id_header, len);
                id_buf[len] = '\0';
                *req_id = id_buf;
            }
        }
    }

    return total;
}

int main(void) {
    /* Parse AWS_LAMBDA_RUNTIME_API env var into host:port */
    const char *api = getenv("AWS_LAMBDA_RUNTIME_API");
    if (!api) {
        fprintf(stderr, "AWS_LAMBDA_RUNTIME_API not set\n");
        return 1;
    }

    const char *colon = strchr(api, ':');
    if (colon) {
        int hlen = colon - api;
        memcpy(host, api, hlen);
        host[hlen] = '\0';
        strncpy(port, colon + 1, sizeof(port) - 1);
    } else {
        strncpy(host, api, sizeof(host) - 1);
        strcpy(port, "80");
    }

    /* Event loop */
    for (;;) {
        char *req_id = NULL;

        /* GET next invocation */
        int n = http_request("GET",
            "/2018-06-01/runtime/invocation/next",
            NULL, 0, buf, sizeof(buf), &req_id);

        if (n <= 0 || !req_id) {
            fprintf(stderr, "Failed to get next invocation\n");
            continue;
        }

        /* Build response — same fields as all other handlers */
        struct timespec ts;
        clock_gettime(CLOCK_REALTIME, &ts);

        struct timespec start, end;
        clock_gettime(CLOCK_MONOTONIC, &start);
        /* "processing" — nothing to do */
        clock_gettime(CLOCK_MONOTONIC, &end);

        long elapsed_us = (end.tv_sec - start.tv_sec) * 1000000L +
                          (end.tv_nsec - start.tv_nsec) / 1000L;

        /* Format ISO 8601 timestamp */
        struct tm tm;
        gmtime_r(&ts.tv_sec, &tm);
        char timestamp[64];
        int tlen = strftime(timestamp, sizeof(timestamp), "%Y-%m-%dT%H:%M:%S", &tm);
        snprintf(timestamp + tlen, sizeof(timestamp) - tlen, ".%03ldZ", ts.tv_nsec / 1000000);

        int resp_len = snprintf(response, sizeof(response),
            "{\"runtime\":\"c\",\"timestamp\":\"%s\","
            "\"processing_time_us\":%ld,"
            "\"message\":\"Hello from C Lambda\"}",
            timestamp, elapsed_us);

        /* POST response */
        char path[256];
        snprintf(path, sizeof(path),
            "/2018-06-01/runtime/invocation/%s/response", req_id);

        http_request("POST", path, response, resp_len,
                     buf, sizeof(buf), NULL);
    }

    return 0;
}
