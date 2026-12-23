// ضغط صورة قبل ما تتخزن مع المنتج/المجموعة/البروفايل.
// الصورة بتتخزن كنص جوه الداتابيز وبترجع مع كل طلب لبيانات المتجر،
// فالحجم الصغير هنا بيفرق جدًا في سرعة فتح المتجر على الموبايل.
// بننزّل الجودة وبعدين الأبعاد بالتدريج لحد ما نوصل للحجم المستهدف،
// فالصورة العادية بتفضل واضحة والكبيرة بس هي اللي بتتضغط أكتر.
export function compressImageFile(file, { maxSide = 800, maxLength = 240000 } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("read"));
      img.onload = () => {
        const sides = [maxSide, 640, 512, 420].filter(
          (side, index, all) => side <= maxSide && all.indexOf(side) === index
        );
        const qualities = [0.78, 0.68, 0.58, 0.48];

        for (const side of sides) {
          const scale = Math.min(1, side / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          for (const quality of qualities) {
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            if (dataUrl.length <= maxLength) {
              resolve(dataUrl);
              return;
            }
          }
        }

        reject(new Error("too-large"));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
