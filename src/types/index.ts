export type Event = {
  id: number;
  title: string;
  start_date: string | null;
  end_date: string | null;
  location: string | null;
  imageUrl: string | null;
  detailsUrl: string | null;
  sourceName: string;
  sourceUrl: string;
};
