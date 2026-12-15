function getSmallestString(s) {
  let arr = s.split('');
  let n = arr.length;
  let found = false;
  let c1 = null, c2 = null;
  
  for (let i = 0; i < n - 1; i++) {
    let suffix = arr.slice(i + 1);
    let minChar = suffix.reduce((min, char) => char < min ? char : min, suffix[0]);
    if (minChar < arr[i]) {
      c1 = arr[i];
      c2 = minChar;
      found = true;
      break;
    }
  }
  
  if (found) {
    for (let k = 0; k < n; k++) {
      if (arr[k] === c1) {
        arr[k] = c2;
      } else if (arr[k] === c2) {
        arr[k] = c1;
      }
    }
  }
  return arr.join('');
}

const testCases = ["cba", "bbaca", "dcb", "baca", "acb"];
testCases.forEach(tc => {
  console.log(`${tc} -> ${getSmallestString(tc)}`);
});
