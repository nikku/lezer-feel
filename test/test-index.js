import {
  parser,
  trackVariables,
  normalizeContextKey,
  VariableContext
} from 'lezer-feel';

import {
  expect
} from 'chai';

import {
  EntriesContext,
  toEntriesContextValue
} from './custom-context.js';

/**
 * @typedef { import('@lezer/lr').ContextTracker } ContextTracker
 */


describe('lezer-feel', function() {

  describe('should parse', function() {

    it('expression', function() {

      // when
      const tree = parser.parse('foo');

      // then
      expect(tree).to.exist;
    });


    it('expression (empty)', function() {

      // then
      const tree = parser.parse('');

      // then
      expect(tree).to.exist;
    });


    it('unaryTests', function() {

      // when
      const tree = parser.configure({ top: 'UnaryTests' }).parse('> 10');

      // then
      expect(tree).to.exist;
    });


    it('unaryTests (empty)', function() {

      // then
      const tree = parser.configure({ top: 'UnaryTests' }).parse('');

      // then
      expect(tree).to.exist;
    });

  });


  it('should configure with context', function() {

    // given
    const tracker = trackVariables({
      '+': 1
    });

    // when
    const configuredParser = parser.configure({
      contextTracker: tracker
    });

    // then
    configuredParser.parse('+');
  });


  it('should allow re-use of context tracker', function() {

    // given
    const tracker = trackVariables({
      a: 100,
      b: 300,
      c: {
        'd + 1': {
          'e**': 31
        }
      }
    });

    // when
    const configuredParser = parser.configure({
      contextTracker: tracker
    });

    // then
    // parse basic variable access
    configuredParser.parse('a + b');

    // parse nested context access
    configuredParser.parse('c.d+ 1.e**');
  });


  it('should parse with small context', function() {

    // given
    const tracker = trackVariables({
      a: 10,
      b: 30,
      'c + d': 10
    });

    // when
    const configuredParser = parser.configure({
      contextTracker: tracker
    });

    // then
    configuredParser.parse('a + b + c+d');
  });


  describe('should parse with cyclic context', function() {

    function parse(context, expression) {
      return parser.configure({
        contextTracker: trackVariables(context)
      }).parse(expression);
    }

    const c = { a: 1 };
    c.self = c;

    const l = /** @type {any[]} */ ([ 1 ]);
    l.push(l);


    it('list of self-referencing contexts', function() {
      expect(parse({ c }, '[c, c]')).to.exist;
    });


    it('list of self-referencing lists', function() {
      expect(parse({ l }, '[l, l]')).to.exist;
    });


    it('if expression', function() {
      expect(parse({ c }, 'if true then c else c')).to.exist;
    });


    it('filter on self-referencing root context', function() {
      expect(parse(c, 'self[1]')).to.exist;
      expect(parse({ l, '1': l }, 'l[1]')).to.exist;
    });


    it('mutually referencing contexts', function() {

      // given
      const a = {};
      const b = { x: a };
      a.x = b;

      // then
      expect(parse({ a, b }, '[a, b]')).to.exist;
    });

  });


  describe('should parse with large context', function() {

    /**
     * @param {number} numberOfKeys
     *
     * @return {Record<string, number>}
     */
    function createContext(numberOfKeys) {

      const context = {};

      for (var i = 0; i < numberOfKeys / 3; i++) {
        context[`key_${i}`] = i;
        context[`key_${i} key_${i - 1}`] = i;
        context[`key_${i}+key_${i - 1}-key_${i - 2}`] = i;
      }

      return Object.freeze(context);
    }


    /**
     * @param { {
     *   context?: any,
     *   tracker?: ContextTracker,
     *   expression: string
     * } } options
     *
     * @return Function
     */
    function verifyParse({ context: _context = undefined, tracker = undefined, expression }) {

      return function() {

        // given
        _context = typeof _context === 'function' ? _context() : _context;

        tracker = tracker || trackVariables(_context);

        // when
        const configuredParser = parser.configure({
          contextTracker: tracker
        });

        // then
        configuredParser.parse(expression);
      };
    }

    testParse({
      name: 'default',
      context: () => createContext(1000)
    });


    describe('with shared context', function() {

      const tracker = trackVariables(
        createContext(1000)
      );

      testParse({
        name: 'default',
        tracker
      });

    });


    testParse({
      name: 'custom entries context',
      context: () => toEntriesContextValue(
        createContext(1000)
      )
    });


    /**
     * @param { {
     *   name: string
     *   context?: any,
     *   tracker?: ContextTracker,
     * } } options
     *
     * @return Function
     */
    function testParse({ name, context = undefined, tracker = undefined }) {

      describe(name, function() {

        // log all test timings
        this.slow(1);

        it('basic', verifyParse({
          context,
          tracker,
          expression: 'key_191 + key_999'
        }));


        it('many keys', verifyParse({
          context,
          tracker,
          expression: `
            key_191 +
            key_999 +
            key_311 +
            key_111 +
            key_134 +
            key_718 +
            key_7 +
            key_876 +
            key_132 +
            key_718 +
            key_717 +
            non_existing_key
          `
        }));


        it('many keys (special)', verifyParse({
          context,
          tracker,
          expression: `
            key_191 key_190 +
            key_999 key_998 +
            key_311 key_310 +
            key_111 key_110 +
            key_134 + key_133 - key_132 +
            key_718 + key_717 - key_716 +
            key_7 key_6 +
            key_876 key_875 +
            key_132 key_131 +
            key_718 key_717 +
            key_717 key_716 +
            non_existing_key
          `
        }));


        it('FEEL context', verifyParse({
          context,
          tracker,
          expression: `
            {
              a: key_191,
              b: key_999,
              c: key_311,
              d: key_111,
              e: key_134,
              f: key_718,
              g: key_7,
              h: key_876,
              i: key_132,
              j: key_718,
              k: key_717,
              l: non_existing_key
            }
          `
        }));


        it('FEEL context (special)', verifyParse({
          context,
          tracker,
          expression: `
            {
              a: key_191 key_190,
              b: key_999 key_998,
              c: key_311 key_310,
              d: key_111 key_110,
              e: key_134 + key_133 - key_132,
              f: key_718 + key_717 - key_716,
              g: key_7 key_6,
              h: key_876 key_875,
              i: key_132 key_131,
              j: key_718 key_717,
              k: key_717 key_716,
              l: non_existing_key
            }
          `
        }));


        it('nested FEEL contexts', verifyParse({
          context,
          tracker,
          expression: `
            {
              a: {
                bb: key_11,
                b: {
                  cc: key_999,
                  c: {
                    dd: key_51,
                    d: {
                      ee: key_113,
                      e: {
                        f: key_191
                      }
                    }
                  }
                }
              }
            }
          `
        }));


        it('nested branched FEEL contexts', verifyParse({
          context,
          tracker,
          expression: `
            {
              a: if x0 then {
                bb: if x1 then key_11 else {
                  cc: key_444
                },
                b: if x2 then {
                  cc: key_999,
                  c: if x3 then {
                    dd: key_51,
                    d: if x10 then {
                      ee: key_113,
                      e: {
                        f: key_191
                      }
                    } else {
                      e: if x11 then key1333 else key50000
                    }
                  } else {
                    d: if x4 then key_15 else {
                      cc: key_441
                    }
                  }
                } else {
                  cc: key_1112
                }
              } else {
                other: key_123
              }
            }
          `
        }));

      });

    }

  });


  describe('custom entries context', function() {

    it('should ignore external meta-data', function() {

      // given
      const context = toEntriesContextValue({
        'foo +  100': {
          'baa---': 'BAR'
        },
        woop: 'WAAP',
        yup: 'YUP',
        other: {
          nested: {
            thing: 0
          }
        }
      });

      // we don't care about meta-data
      context.meta = {};
      context.meta.meta = context.meta;

      const tracker = trackVariables(context, EntriesContext);

      // when
      const configuredParser = parser.configure({
        contextTracker: tracker
      });

      // then
      configuredParser.parse('foo +  100.baa--- + woop + yup + other.nested.thing');
    });

  });


  describe('VariableContext#merge', function() {

    it('should merge shared contexts', function() {

      // given
      function createShared(key) {

        let context = { [ key ]: true };

        for (let i = 0; i < 24; i++) {
          context = { a: context, b: context };
        }

        return context;
      }

      // when
      let merged = new VariableContext(createShared('left')).merge(createShared('right'));

      // then
      for (let i = 0; i < 24; i++) {
        expect(merged.get('a').getKeys()).to.eql(merged.get('b').getKeys());

        merged = merged.get('b');
      }

      expect(merged.getKeys()).to.eql([ 'left', 'right' ]);
    });


    it('should preserve both input key sets through mutual cycles', function() {

      // given
      const left = { left: true };
      left.x = { leftNested: true, x: left };
      const right = { right: true };
      right.x = { rightNested: true, x: right };

      // when
      const merged = new VariableContext(left).merge(right);

      // then
      expect(merged.getKeys()).to.have.members([ 'left', 'right', 'x' ]);
      expect(merged.get('x').getKeys()).to.have.members([ 'leftNested', 'rightNested', 'x' ]);
      expect(merged.get('x').get('x').getKeys()).to.have.members([ 'left', 'right', 'x' ]);
      expect(merged.get('x').get('x').get('x').getKeys()).to.have.members([ 'leftNested', 'rightNested', 'x' ]);
    });


    it('should merge deeply nested contexts', function() {

      // given
      const depth = 20000;

      function createNested(key) {

        let context = { [ key ]: true };

        for (let i = 0; i < depth; i++) {
          context = { nested: context };
        }

        return context;
      }

      // when
      let merged = new VariableContext(createNested('left')).merge(createNested('right'));

      // then
      for (let i = 0; i < depth; i++) {
        merged = merged.get('nested');
      }

      expect(merged.getKeys()).to.eql([ 'left', 'right' ]);
    });

  });


  describe('normalizeContextKey', function() {

    it('should normalize string', function() {

      expect(normalizeContextKey('A+B  C')).to.eql('A + B C');

      expect(normalizeContextKey('A\'111+B  C')).to.eql('A \' 111 + B C');

      expect(normalizeContextKey('a**\'s')).to.eql('a ** \' s');

      expect(normalizeContextKey('a***')).to.eql('a ** *');

    });

  });

});