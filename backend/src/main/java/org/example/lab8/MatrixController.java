package org.example.lab8;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@RestController
@RequestMapping("/api/multiply")
@CrossOrigin(origins = "*")
public class MatrixController {
    @GetMapping("/server-data")
    public Map<String, Object> serverData(
            @RequestParam(defaultValue = "500") int size,
            @RequestParam(defaultValue = "0") int threads,
            @RequestParam(defaultValue = "false") boolean returnResult) {

        int threadCount = resolveThreadCount(threads);

        long genStart = System.nanoTime();
        double[][] a = randomMatrix(size);
        double[][] b = randomMatrix(size);
        long genEnd = System.nanoTime();

        long computeStart = System.nanoTime();
        double[][] c = new StripedMultiplier(threadCount, a, b).run();
        long computeEnd = System.nanoTime();

        Map<String, Object> response = baseResponse(size, threadCount,
                (genEnd - genStart) / 1_000_000.0,
                (computeEnd - computeStart) / 1_000_000.0,
                0.0,
                "server-data");
        if (returnResult) {
            response.put("result", c);
        }
        return response;
    }

    @PostMapping("/client-data")
    public Map<String, Object> clientData(@RequestBody MultiplyRequest request) {
        long uploadEnd = System.nanoTime();

        double[][] a = request.matrixA();
        double[][] b = request.matrixB();
        if (a == null || b == null || a.length == 0 || a.length != b.length) {
            throw new IllegalArgumentException("matrixA та matrixB повинні бути квадратними і однакового розміру");
        }
        int size = a.length;
        int threadCount = resolveThreadCount(request.threads() == null ? 0 : request.threads());

        long computeStart = System.nanoTime();
        double[][] c = new StripedMultiplier(threadCount, a, b).run();
        long computeEnd = System.nanoTime();

        double uploadMs = request.clientSendStartNanos() > 0
                ? (uploadEnd - request.clientSendStartNanos()) / 1_000_000.0
                : 0.0;

        Map<String, Object> response = baseResponse(size, threadCount,
                0.0,
                (computeEnd - computeStart) / 1_000_000.0,
                uploadMs,
                "client-data");
        if (Boolean.TRUE.equals(request.returnResult())) {
            response.put("result", c);
        }
        return response;
    }

    @GetMapping("/info")
    public Map<String, Object> info() {
        return Map.of(
                "availableProcessors", Runtime.getRuntime().availableProcessors(),
                "javaVersion", System.getProperty("java.version")
        );
    }

    private int resolveThreadCount(int requested) {
        if (requested <= 0) {
            return Runtime.getRuntime().availableProcessors();
        }
        return requested;
    }

    private double[][] randomMatrix(int n) {
        double[][] m = new double[n][n];
        ThreadLocalRandom rng = ThreadLocalRandom.current();
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                m[i][j] = rng.nextDouble();
            }
        }
        return m;
    }

    private Map<String, Object> baseResponse(int size, int threads,
                                             double generationMs, double computeMs, double uploadMs,
                                             String mode) {
        return new java.util.LinkedHashMap<>(Map.of(
                "mode", mode,
                "size", size,
                "threads", threads,
                "generationMs", generationMs,
                "computeMs", computeMs,
                "uploadMs", uploadMs,
                "totalServerMs", generationMs + computeMs
        ));
    }

    public record MultiplyRequest(
            double[][] matrixA,
            double[][] matrixB,
            Integer threads,
            Boolean returnResult,
            long clientSendStartNanos) {
    }
}
