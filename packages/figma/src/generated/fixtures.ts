// Generated from @uiuxengine/fixtures by pnpm generate. Do not edit.
import type { DefinitionSet } from "@uiuxengine/core";

/** The namespace of the fixture components. */
export const FIXTURE_NAMESPACE = "fixture";

/** The token collection only revisions use, which a self-test creates and removes. */
export const SCRATCH_COLLECTION = "fixture";

/** Successive versions of the fixture set: each renames things the one before defined. */
export const fixtureRevisions: readonly DefinitionSet[] = [
  {
    "namespace": "fixture",
    "collections": [
      {
        "id": "fixture",
        "name": "Fixture",
        "modes": [
          "value"
        ],
        "defaultMode": "value",
        "tokens": {
          "value": {
            "fixture": {
              "outline": {
                "$type": "color",
                "$value": "{palette.neutral.300}"
              },
              "highlight": {
                "$type": "color",
                "$value": "{palette.violet.500}"
              }
            }
          }
        }
      }
    ],
    "components": [
      {
        "contract": {
          "id": "fixture.badge",
          "name": "badge",
          "version": "0.0.0",
          "description": "A non-interactive status label.",
          "props": {
            "tone": {
              "kind": "enum",
              "values": [
                "neutral",
                "accent",
                "danger"
              ],
              "default": "neutral"
            },
            "label": {
              "kind": "text",
              "required": true,
              "maxLength": 40
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "icon": {
              "kind": "icon"
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "span"
          }
        },
        "design": {
          "component": "fixture.badge",
          "axes": [
            "tone"
          ],
          "states": {
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "inline": true,
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.sm"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.sm"
                }
              },
              "height": {
                "fixed": {
                  "token": "control.height.sm"
                }
              }
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "fixture.outline"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "icon",
                "kind": "icon",
                "source": {
                  "slot": "icon"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "check"
                },
                "visibleWhen": [
                  {
                    "prop": "icon",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.sm"
                  }
                }
              },
              {
                "id": "label",
                "kind": "text",
                "content": {
                  "prop": "label"
                },
                "placeholder": "Badge",
                "style": {
                  "fontFamily": {
                    "token": "font.family.ui"
                  },
                  "fontSize": {
                    "token": "font.size.sm"
                  },
                  "lineHeight": {
                    "token": "font.line-height.sm"
                  },
                  "fontWeight": {
                    "token": "font.weight.control"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "neutral",
              "when": {
                "props": {
                  "tone": "neutral"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.surface"
                    },
                    "foreground": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "accent",
              "when": {
                "props": {
                  "tone": "accent"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.primary.bg"
                    },
                    "foreground": {
                      "token": "color.action.primary.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "danger",
              "when": {
                "props": {
                  "tone": "danger"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.danger.bg"
                    },
                    "foreground": {
                      "token": "color.action.danger.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "fixture.highlight"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.card",
          "name": "card",
          "version": "0.0.0",
          "description": "A container with a title row, optional text, a list, a divider and an action. No axes.",
          "props": {
            "title": {
              "kind": "text",
              "required": true
            },
            "description": {
              "kind": "text"
            },
            "meta": {
              "kind": "text"
            },
            "actionLabel": {
              "kind": "text",
              "maxLength": 80
            },
            "divided": {
              "kind": "boolean",
              "default": false
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "icon": {
              "kind": "icon"
            },
            "content": {
              "kind": "content",
              "accepts": [
                "fixture.list"
              ]
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "div"
          }
        },
        "design": {
          "component": "fixture.card",
          "axes": [],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover"
              ]
            },
            "focus": {
              "kind": "focus"
            },
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "gap": {
                "token": "control.gap.lg"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.lg"
                },
                "y": {
                  "token": "control.padding-x.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              },
              "shadow": {
                "token": "shadow.raised"
              }
            },
            "children": [
              {
                "id": "header",
                "kind": "frame",
                "layout": {
                  "direction": "horizontal",
                  "align": "center",
                  "justify": "space-between",
                  "gap": {
                    "token": "control.gap.md"
                  },
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "title",
                    "kind": "text",
                    "content": {
                      "prop": "title"
                    },
                    "placeholder": "Card title",
                    "style": {
                      "typography": {
                        "token": "text.control.md"
                      }
                    }
                  },
                  {
                    "id": "icon",
                    "kind": "icon",
                    "source": {
                      "slot": "icon"
                    },
                    "placeholder": {
                      "type": "icon",
                      "id": "info-circle"
                    },
                    "visibleWhen": [
                      {
                        "prop": "icon",
                        "present": true
                      }
                    ],
                    "style": {
                      "size": {
                        "token": "icon.size.md"
                      }
                    }
                  }
                ]
              },
              {
                "id": "description",
                "kind": "text",
                "content": {
                  "prop": "description"
                },
                "placeholder": "Supporting text",
                "visibleWhen": [
                  {
                    "prop": "description",
                    "present": true
                  }
                ],
                "layout": {
                  "wrap": "words",
                  "truncate": "end",
                  "maxLines": 3,
                  "width": "fill"
                },
                "style": {
                  "typography": {
                    "token": "text.body.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              },
              {
                "id": "content",
                "kind": "slot",
                "source": {
                  "slot": "content"
                },
                "visibleWhen": [
                  {
                    "prop": "content",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list",
                    "props": {
                      "label": "Folders",
                      "items": [
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "inbox",
                            "label": "Inbox"
                          }
                        },
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "sent",
                            "label": "Sent"
                          }
                        }
                      ]
                    }
                  }
                ]
              },
              {
                "id": "divider",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "divided",
                    "equals": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "width": "fill",
                  "height": {
                    "fixed": {
                      "token": "stroke.control"
                    }
                  }
                },
                "style": {
                  "fill": {
                    "token": "color.border.default"
                  }
                },
                "children": []
              },
              {
                "id": "footer",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "meta",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "justify": "end",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "meta",
                    "kind": "text",
                    "content": {
                      "prop": "meta"
                    },
                    "placeholder": "Updated today",
                    "style": {
                      "typography": {
                        "token": "text.body.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "action",
                "kind": "instance",
                "component": "uiux.button",
                "visibleWhen": [
                  {
                    "prop": "actionLabel",
                    "present": true
                  }
                ],
                "props": {
                  "variant": "secondary",
                  "size": "sm",
                  "label": {
                    "prop": "actionLabel",
                    "placeholder": "Open"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                },
                "description": {
                  "style": {
                    "color": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "selected-hover",
              "when": {
                "states": {
                  "pointer": "hover",
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "shadow": "none"
                  }
                }
              }
            },
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      },
                      "offset": {
                        "token": "stroke.focus-offset"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list-item",
          "name": "listItem",
          "version": "0.0.0",
          "description": "A row with a leading icon, a label over a detail line, and a chevron.",
          "props": {
            "size": {
              "kind": "enum",
              "values": [
                "sm",
                "md"
              ],
              "default": "md"
            },
            "value": {
              "kind": "text",
              "required": true
            },
            "label": {
              "kind": "text",
              "required": true
            },
            "detail": {
              "kind": "text"
            },
            "disabled": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "leadingIcon": {
              "kind": "icon"
            }
          },
          "item": {
            "key": "value",
            "text": "label",
            "disabled": "disabled"
          },
          "state": {
            "active": {
              "kind": "boolean"
            },
            "selected": {
              "kind": "boolean"
            }
          },
          "semantics": {
            "role": "option",
            "nativeElement": "div",
            "states": {
              "disabled": "aria-disabled",
              "selected": "aria-selected"
            }
          }
        },
        "design": {
          "component": "fixture.list-item",
          "axes": [
            "size"
          ],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover",
                "pressed"
              ]
            },
            "active": {
              "kind": "state",
              "state": "active"
            },
            "selected": {
              "kind": "state",
              "state": "selected"
            },
            "disabled": {
              "kind": "prop",
              "prop": "disabled",
              "suppresses": [
                "pointer",
                "active"
              ]
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.md"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.md"
                },
                "y": {
                  "token": "control.gap.md"
                }
              },
              "width": "fill",
              "minWidth": 240,
              "minHeight": {
                "token": "control.height.md"
              }
            },
            "style": {
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              }
            },
            "children": [
              {
                "id": "leading-icon",
                "kind": "icon",
                "source": {
                  "slot": "leadingIcon"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "folder"
                },
                "visibleWhen": [
                  {
                    "prop": "leadingIcon",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  }
                }
              },
              {
                "id": "text",
                "kind": "frame",
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "label",
                    "kind": "text",
                    "content": {
                      "prop": "label"
                    },
                    "placeholder": "Item",
                    "layout": {
                      "truncate": "end",
                      "width": "fill"
                    },
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "fontWeight": {
                        "token": "font.weight.control"
                      }
                    }
                  },
                  {
                    "id": "detail",
                    "kind": "text",
                    "content": {
                      "prop": "detail"
                    },
                    "placeholder": "Detail",
                    "visibleWhen": [
                      {
                        "prop": "detail",
                        "present": true
                      }
                    ],
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "chevron",
                "kind": "icon",
                "source": {
                  "icon": {
                    "type": "icon",
                    "id": "chevron-right"
                  }
                },
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "sm",
              "when": {
                "props": {
                  "size": "sm"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.sm"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.sm"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.sm"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                }
              }
            },
            {
              "id": "md",
              "when": {
                "props": {
                  "size": "md"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.md"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.md"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.md"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                }
              }
            },
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "pressed",
              "when": {
                "states": {
                  "pointer": "pressed"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.ghost.bg-hover"
                    }
                  }
                }
              }
            },
            {
              "id": "active",
              "when": {
                "states": {
                  "active": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.icon.accent"
                    }
                  }
                }
              }
            },
            {
              "id": "disabled",
              "when": {
                "states": {
                  "disabled": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    },
                    "foreground": {
                      "token": "color.fg.muted"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.fg.disabled"
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list",
          "name": "list",
          "version": "0.0.0",
          "description": "A list of list items, named for assistive technology by its label, in which several can be selected.",
          "props": {
            "label": {
              "kind": "text",
              "required": true
            }
          },
          "slots": {
            "items": {
              "kind": "content",
              "accepts": [
                "fixture.list-item"
              ],
              "multiple": true,
              "required": true
            }
          },
          "state": {
            "value": {
              "kind": "list",
              "event": "valueChange",
              "description": "The keys of the selected items."
            }
          },
          "events": {
            "valueChange": {
              "payload": {
                "value": {
                  "kind": "list"
                }
              }
            }
          },
          "constraints": [
            {
              "kind": "keyOf",
              "state": "value",
              "slot": "items"
            }
          ],
          "semantics": {
            "role": "listbox",
            "nativeElement": "div",
            "label": "label",
            "multiselectable": true,
            "activeDescendant": "root"
          }
        },
        "design": {
          "component": "fixture.list",
          "axes": [],
          "states": {
            "focus": {
              "kind": "focus"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "padding": {
                "y": {
                  "token": "control.gap.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "items",
                "kind": "slot",
                "source": {
                  "slot": "items"
                },
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "inbox",
                      "label": "Inbox",
                      "detail": "12 unread"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "drafts",
                      "label": "Drafts"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "archive",
                      "label": "Archive",
                      "disabled": true
                    }
                  }
                ]
              }
            ]
          },
          "rules": [
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      }
    ],
    "records": []
  },
  {
    "namespace": "fixture",
    "collections": [
      {
        "id": "fixture",
        "name": "Fixture",
        "modes": [
          "value"
        ],
        "defaultMode": "value",
        "tokens": {
          "value": {
            "fixture": {
              "outline": {
                "$type": "color",
                "$value": "{palette.neutral.300}"
              },
              "emphasis": {
                "$type": "color",
                "$value": "{palette.violet.500}",
                "$extensions": {
                  "uiuxengine": {
                    "key": "fixture.highlight"
                  }
                }
              }
            }
          }
        }
      }
    ],
    "components": [
      {
        "contract": {
          "id": "fixture.badge",
          "name": "badge",
          "version": "0.0.0",
          "description": "A non-interactive status label.",
          "props": {
            "tone": {
              "kind": "enum",
              "values": [
                "neutral",
                "brand",
                "danger"
              ],
              "default": "neutral",
              "valueKeys": {
                "brand": "accent"
              }
            },
            "caption": {
              "kind": "text",
              "required": true,
              "maxLength": 40,
              "key": "label"
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "glyph": {
              "kind": "icon",
              "key": "icon"
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "span"
          }
        },
        "design": {
          "component": "fixture.badge",
          "axes": [
            "tone"
          ],
          "states": {
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "inline": true,
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.sm"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.sm"
                }
              },
              "height": {
                "fixed": {
                  "token": "control.height.sm"
                }
              }
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "fixture.outline"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "icon",
                "kind": "icon",
                "source": {
                  "slot": "glyph"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "check"
                },
                "visibleWhen": [
                  {
                    "prop": "glyph",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.sm"
                  }
                }
              },
              {
                "id": "text",
                "kind": "text",
                "content": {
                  "prop": "caption"
                },
                "placeholder": "Badge",
                "style": {
                  "fontFamily": {
                    "token": "font.family.ui"
                  },
                  "fontSize": {
                    "token": "font.size.sm"
                  },
                  "lineHeight": {
                    "token": "font.line-height.sm"
                  },
                  "fontWeight": {
                    "token": "font.weight.control"
                  }
                },
                "key": "label"
              }
            ]
          },
          "rules": [
            {
              "id": "neutral",
              "when": {
                "props": {
                  "tone": "neutral"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.surface"
                    },
                    "foreground": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "accent",
              "when": {
                "props": {
                  "tone": "brand"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.primary.bg"
                    },
                    "foreground": {
                      "token": "color.action.primary.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "danger",
              "when": {
                "props": {
                  "tone": "danger"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.danger.bg"
                    },
                    "foreground": {
                      "token": "color.action.danger.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "fixture.emphasis"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.card",
          "name": "card",
          "version": "0.0.0",
          "description": "A container with a title row, optional text, a list, a divider and an action. No axes.",
          "props": {
            "title": {
              "kind": "text",
              "required": true
            },
            "description": {
              "kind": "text"
            },
            "meta": {
              "kind": "text"
            },
            "actionLabel": {
              "kind": "text",
              "maxLength": 80
            },
            "divided": {
              "kind": "boolean",
              "default": false
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "icon": {
              "kind": "icon"
            },
            "content": {
              "kind": "content",
              "accepts": [
                "fixture.list"
              ]
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "div"
          }
        },
        "design": {
          "component": "fixture.card",
          "axes": [],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover"
              ]
            },
            "focus": {
              "kind": "focus"
            },
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "gap": {
                "token": "control.gap.md"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.lg"
                },
                "y": {
                  "token": "control.padding-x.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              },
              "shadow": {
                "token": "shadow.raised"
              }
            },
            "children": [
              {
                "id": "header",
                "kind": "frame",
                "layout": {
                  "direction": "horizontal",
                  "align": "center",
                  "justify": "space-between",
                  "gap": {
                    "token": "control.gap.md"
                  },
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "title",
                    "kind": "text",
                    "content": {
                      "prop": "title"
                    },
                    "placeholder": "Card title",
                    "style": {
                      "typography": {
                        "token": "text.control.md"
                      }
                    }
                  },
                  {
                    "id": "icon",
                    "kind": "icon",
                    "source": {
                      "slot": "icon"
                    },
                    "placeholder": {
                      "type": "icon",
                      "id": "info-circle"
                    },
                    "visibleWhen": [
                      {
                        "prop": "icon",
                        "present": true
                      }
                    ],
                    "style": {
                      "size": {
                        "token": "icon.size.md"
                      }
                    }
                  }
                ]
              },
              {
                "id": "description",
                "kind": "text",
                "content": {
                  "prop": "description"
                },
                "placeholder": "Supporting text",
                "visibleWhen": [
                  {
                    "prop": "description",
                    "present": true
                  }
                ],
                "layout": {
                  "wrap": "words",
                  "truncate": "end",
                  "maxLines": 3,
                  "width": "fill"
                },
                "style": {
                  "typography": {
                    "token": "text.body.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              },
              {
                "id": "content",
                "kind": "slot",
                "source": {
                  "slot": "content"
                },
                "visibleWhen": [
                  {
                    "prop": "content",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list",
                    "props": {
                      "label": "Folders",
                      "items": [
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "inbox",
                            "label": "Inbox"
                          }
                        },
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "sent",
                            "label": "Sent"
                          }
                        }
                      ]
                    }
                  }
                ]
              },
              {
                "id": "divider",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "divided",
                    "equals": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "width": "fill",
                  "height": {
                    "fixed": {
                      "token": "stroke.control"
                    }
                  }
                },
                "style": {
                  "fill": {
                    "token": "color.border.default"
                  }
                },
                "children": []
              },
              {
                "id": "footer",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "meta",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "justify": "end",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "meta",
                    "kind": "text",
                    "content": {
                      "prop": "meta"
                    },
                    "placeholder": "Updated today",
                    "style": {
                      "typography": {
                        "token": "text.body.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "action",
                "kind": "instance",
                "component": "uiux.button",
                "visibleWhen": [
                  {
                    "prop": "actionLabel",
                    "present": true
                  }
                ],
                "props": {
                  "variant": "secondary",
                  "size": "sm",
                  "label": {
                    "prop": "actionLabel",
                    "placeholder": "Open"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                },
                "description": {
                  "style": {
                    "color": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "selected-hover",
              "when": {
                "states": {
                  "pointer": "hover",
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "shadow": "none"
                  }
                }
              }
            },
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      },
                      "offset": {
                        "token": "stroke.focus-offset"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list-item",
          "name": "listItem",
          "version": "0.0.0",
          "description": "A row with a leading icon, a label over a detail line, and a chevron.",
          "props": {
            "size": {
              "kind": "enum",
              "values": [
                "sm",
                "md"
              ],
              "default": "md"
            },
            "value": {
              "kind": "text",
              "required": true
            },
            "label": {
              "kind": "text",
              "required": true
            },
            "detail": {
              "kind": "text"
            },
            "disabled": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "leadingIcon": {
              "kind": "icon"
            }
          },
          "item": {
            "key": "value",
            "text": "label",
            "disabled": "disabled"
          },
          "state": {
            "active": {
              "kind": "boolean"
            },
            "selected": {
              "kind": "boolean"
            }
          },
          "semantics": {
            "role": "option",
            "nativeElement": "div",
            "states": {
              "disabled": "aria-disabled",
              "selected": "aria-selected"
            }
          }
        },
        "design": {
          "component": "fixture.list-item",
          "axes": [
            "size"
          ],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover",
                "pressed"
              ]
            },
            "active": {
              "kind": "state",
              "state": "active"
            },
            "selected": {
              "kind": "state",
              "state": "selected"
            },
            "disabled": {
              "kind": "prop",
              "prop": "disabled",
              "suppresses": [
                "pointer",
                "active"
              ]
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.md"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.md"
                },
                "y": {
                  "token": "control.gap.sm"
                }
              },
              "width": "fill",
              "minWidth": 240,
              "minHeight": {
                "token": "control.height.md"
              }
            },
            "style": {
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              }
            },
            "children": [
              {
                "id": "leading-icon",
                "kind": "icon",
                "source": {
                  "slot": "leadingIcon"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "folder"
                },
                "visibleWhen": [
                  {
                    "prop": "leadingIcon",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  }
                }
              },
              {
                "id": "text",
                "kind": "frame",
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "label",
                    "kind": "text",
                    "content": {
                      "prop": "label"
                    },
                    "placeholder": "Item",
                    "layout": {
                      "truncate": "end",
                      "width": "fill"
                    },
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "fontWeight": {
                        "token": "font.weight.control"
                      }
                    }
                  },
                  {
                    "id": "detail",
                    "kind": "text",
                    "content": {
                      "prop": "detail"
                    },
                    "placeholder": "Detail",
                    "visibleWhen": [
                      {
                        "prop": "detail",
                        "present": true
                      }
                    ],
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "chevron",
                "kind": "icon",
                "source": {
                  "icon": {
                    "type": "icon",
                    "id": "chevron-right"
                  }
                },
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "sm",
              "when": {
                "props": {
                  "size": "sm"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.sm"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.sm"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.sm"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                }
              }
            },
            {
              "id": "md",
              "when": {
                "props": {
                  "size": "md"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.md"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.md"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.md"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                }
              }
            },
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "pressed",
              "when": {
                "states": {
                  "pointer": "pressed"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.ghost.bg-hover"
                    }
                  }
                }
              }
            },
            {
              "id": "active",
              "when": {
                "states": {
                  "active": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.icon.accent"
                    }
                  }
                }
              }
            },
            {
              "id": "disabled",
              "when": {
                "states": {
                  "disabled": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    },
                    "foreground": {
                      "token": "color.fg.muted"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.fg.disabled"
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list",
          "name": "list",
          "version": "0.0.0",
          "description": "A list of list items, named for assistive technology by its label, in which several can be selected.",
          "props": {
            "label": {
              "kind": "text",
              "required": true
            }
          },
          "slots": {
            "items": {
              "kind": "content",
              "accepts": [
                "fixture.list-item"
              ],
              "multiple": true,
              "required": true
            }
          },
          "state": {
            "value": {
              "kind": "list",
              "event": "valueChange",
              "description": "The keys of the selected items."
            }
          },
          "events": {
            "valueChange": {
              "payload": {
                "value": {
                  "kind": "list"
                }
              }
            }
          },
          "constraints": [
            {
              "kind": "keyOf",
              "state": "value",
              "slot": "items"
            }
          ],
          "semantics": {
            "role": "listbox",
            "nativeElement": "div",
            "label": "label",
            "multiselectable": true,
            "activeDescendant": "root"
          }
        },
        "design": {
          "component": "fixture.list",
          "axes": [],
          "states": {
            "focus": {
              "kind": "focus"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "padding": {
                "y": {
                  "token": "control.gap.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "items",
                "kind": "slot",
                "source": {
                  "slot": "items"
                },
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "inbox",
                      "label": "Inbox",
                      "detail": "12 unread"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "drafts",
                      "label": "Drafts"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "archive",
                      "label": "Archive",
                      "disabled": true
                    }
                  }
                ]
              }
            ]
          },
          "rules": [
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      }
    ],
    "records": [
      {
        "kind": "token",
        "from": "fixture.highlight",
        "to": "fixture.emphasis",
        "since": "0.0.2"
      },
      {
        "kind": "part",
        "component": "fixture.badge",
        "from": "label",
        "to": "text",
        "since": "0.0.2"
      },
      {
        "kind": "prop",
        "component": "fixture.badge",
        "from": "label",
        "to": "caption",
        "since": "0.0.2"
      },
      {
        "kind": "value",
        "component": "fixture.badge",
        "prop": "tone",
        "from": "accent",
        "to": "brand",
        "since": "0.0.2"
      },
      {
        "kind": "slot",
        "component": "fixture.badge",
        "from": "icon",
        "to": "glyph",
        "since": "0.0.2"
      }
    ]
  },
  {
    "namespace": "fixture",
    "collections": [
      {
        "id": "fixture",
        "name": "Fixture",
        "modes": [
          "value"
        ],
        "defaultMode": "value",
        "tokens": {
          "value": {
            "fixture": {
              "emphasis": {
                "$type": "color",
                "$value": "{palette.neutral.300}",
                "$extensions": {
                  "uiuxengine": {
                    "key": "fixture.outline"
                  }
                }
              },
              "outline": {
                "$type": "color",
                "$value": "{palette.violet.500}",
                "$extensions": {
                  "uiuxengine": {
                    "key": "fixture.highlight"
                  }
                }
              }
            }
          }
        }
      }
    ],
    "components": [
      {
        "contract": {
          "id": "fixture.badge",
          "name": "badge",
          "version": "0.0.0",
          "description": "A non-interactive status label.",
          "props": {
            "tone": {
              "kind": "enum",
              "values": [
                "neutral",
                "brand",
                "danger"
              ],
              "default": "neutral",
              "valueKeys": {
                "brand": "accent"
              }
            },
            "caption": {
              "kind": "text",
              "required": true,
              "maxLength": 40,
              "key": "label"
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "glyph": {
              "kind": "icon",
              "key": "icon"
            },
            "icon": {
              "kind": "icon",
              "key": "trailing"
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "span"
          }
        },
        "design": {
          "component": "fixture.badge",
          "axes": [
            "tone"
          ],
          "states": {
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "inline": true,
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.sm"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.sm"
                }
              },
              "height": {
                "fixed": {
                  "token": "control.height.sm"
                }
              }
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "fixture.emphasis"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "icon",
                "kind": "icon",
                "source": {
                  "slot": "glyph"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "check"
                },
                "visibleWhen": [
                  {
                    "prop": "glyph",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.sm"
                  }
                }
              },
              {
                "id": "caption",
                "kind": "text",
                "content": {
                  "prop": "caption"
                },
                "placeholder": "Badge",
                "style": {
                  "fontFamily": {
                    "token": "font.family.ui"
                  },
                  "fontSize": {
                    "token": "font.size.sm"
                  },
                  "lineHeight": {
                    "token": "font.line-height.sm"
                  },
                  "fontWeight": {
                    "token": "font.weight.control"
                  }
                },
                "key": "label"
              },
              {
                "id": "trailing-icon",
                "kind": "icon",
                "source": {
                  "slot": "icon"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "chevron-right"
                },
                "visibleWhen": [
                  {
                    "prop": "icon",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.sm"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "neutral",
              "when": {
                "props": {
                  "tone": "neutral"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.surface"
                    },
                    "foreground": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "accent",
              "when": {
                "props": {
                  "tone": "brand"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.primary.bg"
                    },
                    "foreground": {
                      "token": "color.action.primary.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "danger",
              "when": {
                "props": {
                  "tone": "danger"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.danger.bg"
                    },
                    "foreground": {
                      "token": "color.action.danger.fg"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "fixture.outline"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.card",
          "name": "card",
          "version": "0.0.0",
          "description": "A container with a title row, optional text, a list, a divider and an action. No axes.",
          "props": {
            "title": {
              "kind": "text",
              "required": true
            },
            "description": {
              "kind": "text"
            },
            "meta": {
              "kind": "text"
            },
            "actionLabel": {
              "kind": "text",
              "maxLength": 80
            },
            "divided": {
              "kind": "boolean",
              "default": false
            },
            "selected": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "icon": {
              "kind": "icon"
            },
            "content": {
              "kind": "content",
              "accepts": [
                "fixture.list"
              ]
            }
          },
          "semantics": {
            "role": "generic",
            "nativeElement": "div"
          }
        },
        "design": {
          "component": "fixture.card",
          "axes": [],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover"
              ]
            },
            "focus": {
              "kind": "focus"
            },
            "selected": {
              "kind": "prop",
              "prop": "selected"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "gap": {
                "token": "control.gap.md"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.lg"
                },
                "y": {
                  "token": "control.padding-x.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              },
              "shadow": {
                "token": "shadow.raised"
              }
            },
            "children": [
              {
                "id": "header",
                "kind": "frame",
                "layout": {
                  "direction": "horizontal",
                  "align": "center",
                  "justify": "space-between",
                  "gap": {
                    "token": "control.gap.md"
                  },
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "title",
                    "kind": "text",
                    "content": {
                      "prop": "title"
                    },
                    "placeholder": "Card title",
                    "style": {
                      "typography": {
                        "token": "text.control.md"
                      }
                    }
                  },
                  {
                    "id": "icon",
                    "kind": "icon",
                    "source": {
                      "slot": "icon"
                    },
                    "placeholder": {
                      "type": "icon",
                      "id": "info-circle"
                    },
                    "visibleWhen": [
                      {
                        "prop": "icon",
                        "present": true
                      }
                    ],
                    "style": {
                      "size": {
                        "token": "icon.size.md"
                      }
                    }
                  }
                ]
              },
              {
                "id": "description",
                "kind": "text",
                "content": {
                  "prop": "description"
                },
                "placeholder": "Supporting text",
                "visibleWhen": [
                  {
                    "prop": "description",
                    "present": true
                  }
                ],
                "layout": {
                  "wrap": "words",
                  "truncate": "end",
                  "maxLines": 3,
                  "width": "fill"
                },
                "style": {
                  "typography": {
                    "token": "text.body.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              },
              {
                "id": "content",
                "kind": "slot",
                "source": {
                  "slot": "content"
                },
                "visibleWhen": [
                  {
                    "prop": "content",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list",
                    "props": {
                      "label": "Folders",
                      "items": [
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "inbox",
                            "label": "Inbox"
                          }
                        },
                        {
                          "component": "fixture.list-item",
                          "props": {
                            "value": "sent",
                            "label": "Sent"
                          }
                        }
                      ]
                    }
                  }
                ]
              },
              {
                "id": "divider",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "divided",
                    "equals": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "width": "fill",
                  "height": {
                    "fixed": {
                      "token": "stroke.control"
                    }
                  }
                },
                "style": {
                  "fill": {
                    "token": "color.border.default"
                  }
                },
                "children": []
              },
              {
                "id": "footer",
                "kind": "frame",
                "visibleWhen": [
                  {
                    "prop": "meta",
                    "present": true
                  }
                ],
                "layout": {
                  "direction": "horizontal",
                  "justify": "end",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "meta",
                    "kind": "text",
                    "content": {
                      "prop": "meta"
                    },
                    "placeholder": "Updated today",
                    "style": {
                      "typography": {
                        "token": "text.body.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "action",
                "kind": "instance",
                "component": "uiux.button",
                "visibleWhen": [
                  {
                    "prop": "actionLabel",
                    "present": true
                  }
                ],
                "props": {
                  "variant": "secondary",
                  "size": "sm",
                  "label": {
                    "prop": "actionLabel",
                    "placeholder": "Open"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "stroke": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.control"
                      }
                    }
                  }
                },
                "description": {
                  "style": {
                    "color": {
                      "token": "color.fg.default"
                    }
                  }
                }
              }
            },
            {
              "id": "selected-hover",
              "when": {
                "states": {
                  "pointer": "hover",
                  "selected": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "shadow": "none"
                  }
                }
              }
            },
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      },
                      "offset": {
                        "token": "stroke.focus-offset"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list-item",
          "name": "listItem",
          "version": "0.0.0",
          "description": "A row with a leading icon, a label over a detail line, and a chevron.",
          "props": {
            "size": {
              "kind": "enum",
              "values": [
                "sm",
                "md"
              ],
              "default": "md"
            },
            "value": {
              "kind": "text",
              "required": true
            },
            "label": {
              "kind": "text",
              "required": true
            },
            "detail": {
              "kind": "text"
            },
            "disabled": {
              "kind": "boolean",
              "default": false
            }
          },
          "slots": {
            "leadingIcon": {
              "kind": "icon"
            }
          },
          "item": {
            "key": "value",
            "text": "label",
            "disabled": "disabled"
          },
          "state": {
            "active": {
              "kind": "boolean"
            },
            "selected": {
              "kind": "boolean"
            }
          },
          "semantics": {
            "role": "option",
            "nativeElement": "div",
            "states": {
              "disabled": "aria-disabled",
              "selected": "aria-selected"
            }
          }
        },
        "design": {
          "component": "fixture.list-item",
          "axes": [
            "size"
          ],
          "states": {
            "pointer": {
              "kind": "pointer",
              "values": [
                "rest",
                "hover",
                "pressed"
              ]
            },
            "active": {
              "kind": "state",
              "state": "active"
            },
            "selected": {
              "kind": "state",
              "state": "selected"
            },
            "disabled": {
              "kind": "prop",
              "prop": "disabled",
              "suppresses": [
                "pointer",
                "active"
              ]
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "horizontal",
              "align": "center",
              "gap": {
                "token": "control.gap.md"
              },
              "padding": {
                "x": {
                  "token": "control.padding-x.md"
                },
                "y": {
                  "token": "control.gap.sm"
                }
              },
              "width": "fill",
              "minWidth": 240,
              "minHeight": {
                "token": "control.height.md"
              }
            },
            "style": {
              "fill": {
                "token": "color.bg.surface"
              },
              "foreground": {
                "token": "color.fg.default"
              }
            },
            "children": [
              {
                "id": "leading-icon",
                "kind": "icon",
                "source": {
                  "slot": "leadingIcon"
                },
                "placeholder": {
                  "type": "icon",
                  "id": "folder"
                },
                "visibleWhen": [
                  {
                    "prop": "leadingIcon",
                    "present": true
                  }
                ],
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  }
                }
              },
              {
                "id": "text",
                "kind": "frame",
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "children": [
                  {
                    "id": "label",
                    "kind": "text",
                    "content": {
                      "prop": "label"
                    },
                    "placeholder": "Item",
                    "layout": {
                      "truncate": "end",
                      "width": "fill"
                    },
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "fontWeight": {
                        "token": "font.weight.control"
                      }
                    }
                  },
                  {
                    "id": "detail",
                    "kind": "text",
                    "content": {
                      "prop": "detail"
                    },
                    "placeholder": "Detail",
                    "visibleWhen": [
                      {
                        "prop": "detail",
                        "present": true
                      }
                    ],
                    "style": {
                      "fontFamily": {
                        "token": "font.family.ui"
                      },
                      "fontSize": {
                        "token": "font.size.md"
                      },
                      "lineHeight": {
                        "token": "font.line-height.md"
                      },
                      "color": {
                        "token": "color.fg.muted"
                      }
                    }
                  }
                ]
              },
              {
                "id": "chevron",
                "kind": "icon",
                "source": {
                  "icon": {
                    "type": "icon",
                    "id": "chevron-right"
                  }
                },
                "style": {
                  "size": {
                    "token": "icon.size.md"
                  },
                  "color": {
                    "token": "color.fg.muted"
                  }
                }
              }
            ]
          },
          "rules": [
            {
              "id": "sm",
              "when": {
                "props": {
                  "size": "sm"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.sm"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.sm"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.sm"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.sm"
                    },
                    "lineHeight": {
                      "token": "font.line-height.sm"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.sm"
                    }
                  }
                }
              }
            },
            {
              "id": "md",
              "when": {
                "props": {
                  "size": "md"
                }
              },
              "set": {
                "root": {
                  "layout": {
                    "gap": {
                      "token": "control.gap.md"
                    },
                    "padding": {
                      "x": {
                        "token": "control.padding-x.md"
                      }
                    },
                    "minHeight": {
                      "token": "control.height.md"
                    }
                  }
                },
                "label": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "detail": {
                  "style": {
                    "fontSize": {
                      "token": "font.size.md"
                    },
                    "lineHeight": {
                      "token": "font.line-height.md"
                    }
                  }
                },
                "leading-icon": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "size": {
                      "token": "icon.size.md"
                    }
                  }
                }
              }
            },
            {
              "id": "hover",
              "when": {
                "states": {
                  "pointer": "hover"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "pressed",
              "when": {
                "states": {
                  "pointer": "pressed"
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.action.ghost.bg-hover"
                    }
                  }
                }
              }
            },
            {
              "id": "active",
              "when": {
                "states": {
                  "active": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    }
                  }
                }
              }
            },
            {
              "id": "selected",
              "when": {
                "states": {
                  "selected": true
                }
              },
              "set": {
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.icon.accent"
                    }
                  }
                }
              }
            },
            {
              "id": "disabled",
              "when": {
                "states": {
                  "disabled": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "fill": {
                      "token": "color.bg.canvas"
                    },
                    "foreground": {
                      "token": "color.fg.muted"
                    }
                  }
                },
                "chevron": {
                  "style": {
                    "color": {
                      "token": "color.fg.disabled"
                    }
                  }
                }
              }
            }
          ]
        }
      },
      {
        "contract": {
          "id": "fixture.list",
          "name": "list",
          "version": "0.0.0",
          "description": "A list of list items, named for assistive technology by its label, in which several can be selected.",
          "props": {
            "label": {
              "kind": "text",
              "required": true
            }
          },
          "slots": {
            "items": {
              "kind": "content",
              "accepts": [
                "fixture.list-item"
              ],
              "multiple": true,
              "required": true
            }
          },
          "state": {
            "value": {
              "kind": "list",
              "event": "valueChange",
              "description": "The keys of the selected items."
            }
          },
          "events": {
            "valueChange": {
              "payload": {
                "value": {
                  "kind": "list"
                }
              }
            }
          },
          "constraints": [
            {
              "kind": "keyOf",
              "state": "value",
              "slot": "items"
            }
          ],
          "semantics": {
            "role": "listbox",
            "nativeElement": "div",
            "label": "label",
            "multiselectable": true,
            "activeDescendant": "root"
          }
        },
        "design": {
          "component": "fixture.list",
          "axes": [],
          "states": {
            "focus": {
              "kind": "focus"
            }
          },
          "root": {
            "id": "root",
            "kind": "frame",
            "layout": {
              "direction": "vertical",
              "padding": {
                "y": {
                  "token": "control.gap.md"
                }
              },
              "width": "fill",
              "maxWidth": 320
            },
            "style": {
              "radius": {
                "token": "radius.control"
              },
              "fill": {
                "token": "color.bg.surface"
              },
              "stroke": {
                "color": {
                  "token": "color.border.default"
                },
                "width": {
                  "token": "stroke.control"
                }
              }
            },
            "children": [
              {
                "id": "items",
                "kind": "slot",
                "source": {
                  "slot": "items"
                },
                "layout": {
                  "direction": "vertical",
                  "width": "fill"
                },
                "items": {
                  "width": "fill"
                },
                "placeholder": [
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "inbox",
                      "label": "Inbox",
                      "detail": "12 unread"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "drafts",
                      "label": "Drafts"
                    }
                  },
                  {
                    "component": "fixture.list-item",
                    "props": {
                      "value": "archive",
                      "label": "Archive",
                      "disabled": true
                    }
                  }
                ]
              }
            ]
          },
          "rules": [
            {
              "id": "focus",
              "when": {
                "states": {
                  "focus": true
                }
              },
              "set": {
                "root": {
                  "style": {
                    "ring": {
                      "color": {
                        "token": "color.focus.ring"
                      },
                      "width": {
                        "token": "stroke.focus"
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      }
    ],
    "records": [
      {
        "kind": "part",
        "component": "fixture.badge",
        "from": "label",
        "to": "text",
        "since": "0.0.2"
      },
      {
        "kind": "prop",
        "component": "fixture.badge",
        "from": "label",
        "to": "caption",
        "since": "0.0.2"
      },
      {
        "kind": "value",
        "component": "fixture.badge",
        "prop": "tone",
        "from": "accent",
        "to": "brand",
        "since": "0.0.2"
      },
      {
        "kind": "part",
        "component": "fixture.badge",
        "from": "text",
        "to": "caption",
        "since": "0.0.3"
      }
    ]
  }
];

/** A project's token override file. Check it with `checkTokenOverrides` before use. */
export const fixtureTokenFile: Readonly<Record<string, unknown>> = {
  "tokenOverridesVersion": 2,
  "engineVersion": "0.5.0",
  "namespace": "fixture",
  "primitives": {
    "fixture": {
      "brand": {
        "600": {
          "$type": "color",
          "$value": {
            "colorSpace": "srgb",
            "components": [
              0.3569,
              0.2392,
              0.9608
            ],
            "alpha": 1,
            "hex": "#5b3df5"
          }
        }
      }
    }
  },
  "overrides": {
    "theme": {
      "light": {
        "color": {
          "action": {
            "primary": {
              "bg": {
                "$type": "color",
                "$value": "{fixture.brand.600}"
              }
            }
          }
        }
      },
      "dark": {
        "color": {
          "action": {
            "primary": {
              "bg": {
                "$type": "color",
                "$value": "{palette.blue.700}"
              }
            }
          }
        }
      }
    },
    "density": {
      "compact": {
        "control": {
          "height": {
            "md": {
              "$type": "dimension",
              "$value": "{size.32}"
            }
          },
          "padding-icon": {
            "md": {
              "$type": "dimension",
              "$value": "{size.8}"
            }
          }
        }
      }
    }
  }
};

/** The paths `fixtureTokenFile` overrides, in any mode. */
export const fixtureOverriddenPaths: readonly string[] = [
  "color.action.primary.bg",
  "control.height.md",
  "control.padding-icon.md"
];
