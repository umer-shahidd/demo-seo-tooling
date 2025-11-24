type QueueTask = {
  runner: () => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
};

export class AsyncQueue {
  private readonly tasks: QueueTask[] = [];
  private activeCount = 0;

  constructor(private readonly concurrency = 2) {}

  enqueue<T>(runner: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.tasks.push({
        runner,
        resolve: (value) => resolve(value as T),
        reject,
      });
      this.processQueue();
    });
  }

  private processQueue(): void {
    if (this.activeCount >= this.concurrency) {
      return;
    }
    const task = this.tasks.shift();
    if (!task) {
      return;
    }
    this.activeCount++;
    task
      .runner()
      .then((result) => task.resolve(result))
      .catch((error) => task.reject(error))
      .finally(() => {
        this.activeCount--;
        this.processQueue();
      });
  }
}

