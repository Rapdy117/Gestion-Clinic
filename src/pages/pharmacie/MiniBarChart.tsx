type Props = {
  data: number[];
  color?: string;
  height?: number;
};

export const MiniBarChart = ({ data, color = '#00f2ff', height = 40 }: Props) => {
  const max = Math.max(...data, 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height }}>
      {data.map((v, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: `${(v / max) * 100}%`,
            minHeight: 2,
            background: i === data.length - 1 ? color : `${color}44`,
            borderRadius: '2px 2px 0 0',
            transition: 'height 0.3s',
          }}
        />
      ))}
    </div>
  );
};
