export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
