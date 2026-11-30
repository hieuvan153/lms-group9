import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class GrantCandidatesDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  search!: string;
}
