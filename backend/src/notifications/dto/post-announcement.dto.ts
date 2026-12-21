import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class PostAnnouncementDto {
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body!: string;
}
