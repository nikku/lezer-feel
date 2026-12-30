import {
  parser,
  trackVariables
} from 'lezer-feel';

import {
  expect
} from 'chai';


describe('performance', function() {

  this.slow(1000);
  this.timeout(20000);


  it('should be linear in context size', verifyLinear(1000, size => ({
    context: createContext(size, i => `name${i}`),
    expression: 'name3 + 1'
  })));


  it('should be linear in context name length', verifyLinear(2000, size => ({
    context: { [ 'a'.repeat(size) ]: 1 },
    expression: '1'
  })));


  it('should be linear in nested context data', verifyLinear(500, size => ({
    context: { list: Array.from({ length: size }, (_, i) => ({ id: i })) },
    expression: 'list[1].id'
  })));


  it('should be linear in number of terms', verifyLinear(250, size => ({
    context: { a: 1 },
    expression: Array(size).fill('a').join(' + ')
  })));


  it('should be linear in path length', verifyLinear(125, size => {
    const context = {};
    context.a = context;

    return {
      context,
      expression: Array(size).fill('a').join('.')
    };
  }));


  it('should be linear in parentheses depth', verifyLinear(100, size => ({
    context: {},
    expression: '('.repeat(size) + '1' + ')'.repeat(size)
  })));


  it('should be linear in filter depth', verifyLinear(200, size => {
    const context = { x: 1 };
    context.a = context;

    return {
      context,
      expression: 'a['.repeat(size) + 'x' + ']'.repeat(size)
    };
  }));


  it('should be linear in number of names overridden by filter', verifyLinear(100, size => {
    const shared = createContext(size, i => `name${i}`);
    const list = Object.fromEntries(createNames(size).map(name => [ name, shared ]));

    return {
      context: { ...list, list },
      expression: 'list[1]'
    };
  }));


  it('should be linear in number of parameters', verifyLinear(125, size => ({
    context: {},
    expression: `function(${ createNames(size).join(', ') }) 1`
  })));


  it('should be linear in number of iterators', verifyLinear(150, size => ({
    context: {},
    expression: `for ${ createNames(size).map(name => `${name} in [ 1 ]`).join(', ') } return 1`
  })));

});


// helpers //////////////

/**
 * Verify that parse time grows linearly with input size.
 *
 * Compares inputs of <size> and <4 * size>: Linear growth takes 4 times
 * as long, quadratic growth 16 times. The limit in between leaves room
 * for noisy timings.
 *
 * @param { number } size
 * @param { (size: number) => { context: any, expression: string } } createInput
 *
 * @return { () => void }
 */
function verifyLinear(size, createInput) {

  return function() {

    // given
    const small = createInput(size);
    const large = createInput(size * 4);

    // when
    let smallTime = Infinity;
    let largeTime = Infinity;

    for (let i = 0; i < 20; i++) {
      smallTime = Math.min(smallTime, measure(small));
      largeTime = Math.min(largeTime, measure(large));
    }

    // then
    expect(largeTime / smallTime).to.be.below(8);
  };
}

function measure({ context, expression }) {
  const start = performance.now();

  parser.configure({
    contextTracker: trackVariables(context)
  }).parse(expression);

  return performance.now() - start;
}

function createContext(size, createName) {
  return Object.fromEntries(
    Array.from({ length: size }, (_, i) => [ createName(i), i ])
  );
}

function createNames(size) {
  return Array.from({ length: size }, (_, i) => `name${i}`);
}
