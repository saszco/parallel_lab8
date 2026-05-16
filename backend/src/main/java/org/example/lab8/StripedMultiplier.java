package org.example.lab8;

import java.util.concurrent.CyclicBarrier;

public class StripedMultiplier {

    private final int threadCount;
    private final double[][] matrixA;
    private final double[][] matrixB;
    private final int size;
    private final double[][] result;

    public StripedMultiplier(int threadCount, double[][] matrixA, double[][] matrixB) {
        this.threadCount = threadCount;
        this.matrixA = matrixA;
        this.matrixB = matrixB;
        this.size = matrixA.length;
        this.result = new double[size][size];
    }

    public double[][] run() {
        Thread[] threads = new Thread[threadCount];
        CyclicBarrier barrier = new CyclicBarrier(threadCount);

        int rowStripHeight = size / threadCount;
        int columnStripWidth = size / threadCount;

        for (int i = 0; i < threadCount; i++) {
            final int threadId = i;
            final int rowStart = threadId * rowStripHeight;
            final int rowEnd = (threadId == threadCount - 1) ? size : rowStart + rowStripHeight;

            threads[i] = new Thread(() -> {
                try {
                    for (int step = 0; step < threadCount; step++) {
                        int currentColumnStrip = (threadId + step) % threadCount;
                        int colStart = currentColumnStrip * columnStripWidth;
                        int colEnd = (currentColumnStrip == threadCount - 1) ? size : colStart + columnStripWidth;

                        multiplyStrips(rowStart, rowEnd, colStart, colEnd);

                        barrier.await();
                    }
                } catch (Exception e) {
                    Thread.currentThread().interrupt();
                }
            });

            threads[i].start();
        }

        for (Thread thread : threads) {
            try {
                thread.join();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }

        return result;
    }

    private void multiplyStrips(int rowStart, int rowEnd, int colStart, int colEnd) {
        for (int row = rowStart; row < rowEnd; row++) {
            for (int col = colStart; col < colEnd; col++) {
                double sum = 0;
                for (int k = 0; k < size; k++) {
                    sum += matrixA[row][k] * matrixB[k][col];
                }
                result[row][col] = sum;
            }
        }
    }
}
