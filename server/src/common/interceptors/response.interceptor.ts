import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => ({
        code: 0,
        message: 'ok',
        data: this.serialize(data)
      }))
    );
  }

  private serialize(value: unknown): unknown {
    if (typeof value === 'bigint') {
      return value.toString();
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.serialize(item));
    }

    if (value && typeof value === 'object') {
      if ('toJSON' in value && value.constructor.name !== 'Object') {
        return (value as { toJSON: () => unknown }).toJSON();
      }

      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, this.serialize(item)])
      );
    }

    return value;
  }
}
